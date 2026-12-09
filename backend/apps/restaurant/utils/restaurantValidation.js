// backend/apps/restaurant/utils/restaurantValidation.js
// Reading and checking what the forms send (pure functions, tested): the
// restaurant page and its menu. Shared helpers (links, hours, contacts):
// main/utils/businessPage.js.

import { cleanPoint } from "../../main/utils/places.js";
import { EMAIL, cleanHours, cleanSocials, cleanUrl, number, phone, pick, readContactVisibility, text, yes } from "../../main/utils/businessPage.js";
import { CUISINES, LIMITS, PAYMENTS, RESTAURANT_KINDS, SERVICE_MODES } from "./restaurantOptions.js";

const isId = (value) => /^[a-f\d]{24}$/i.test(String(value || ""));
const price = (value) => {
    const result = number(value);
    return result === null ? null : Math.round(result * 100) / 100;
};

export function buildRestaurantProfile(body = {}) {
    const errors = {};
    const name = text(body.name, 80);
    const kind = RESTAURANT_KINDS.includes(body.kind) ? body.kind : "restaurant";
    const cuisines = pick(body.cuisines, CUISINES).slice(0, LIMITS.maxCuisines);
    const description = text(body.description, LIMITS.descriptionMax);
    const email = text(body.email, 254).toLowerCase();
    const point = cleanPoint(body.place || {});
    const place = body.place || {};
    const services = Object.fromEntries(SERVICE_MODES.map((mode) => [mode, yes(body.services?.[mode])]));
    const avgPrice = price(body.avgPrice);
    const delivery = body.delivery || {};
    const fee = price(delivery.fee);
    const minOrder = price(delivery.minOrder);

    if (name.length < 2) errors.name = "Write the name of your restaurant.";
    if (!cuisines.length) errors.cuisines = "Choose what you serve.";
    if (description.length < 20) errors.description = "Present your place in a few words (20 characters at least).";
    if (!text(place.city, 60)) errors["place.city"] = "Choose the city.";
    if (email && !EMAIL.test(email)) errors.email = "Write a valid email, or leave it empty.";
    if (!Object.values(services).some(Boolean)) errors.services = "Say how clients eat: on site, take away or delivered.";
    if (avgPrice !== null && (avgPrice < 1 || avgPrice > 5000)) errors.avgPrice = "Enter an average price per person in MAD, or leave it empty.";
    if (services.delivery && fee !== null && (fee < 0 || fee > 1000)) errors["delivery.fee"] = "Enter the delivery fee in MAD, or leave it empty.";

    return {
        data: {
            name,
            kind,
            cuisines,
            tagline: text(body.tagline, 120),
            description,
            avgPrice,
            services,
            delivery: services.delivery ? { fee, minOrder, area: text(delivery.area, 160) } : { fee: null, minOrder: null, area: "" },
            payments: pick(body.payments, PAYMENTS),
            city: text(place.city, 60),
            address: text(place.address, 160),
            lat: point?.lat ?? null,
            lng: point?.lng ?? null,
            hours: cleanHours(body.hours),
            website: cleanUrl(body.website),
            email: EMAIL.test(email) ? email : "",
            businessPhone: phone(body.businessPhone),
            socials: cleanSocials(body.socials),
            contactVisibility: readContactVisibility(body.contactVisibility),
            keepImages: (Array.isArray(body.keepImages) ? body.keepImages : []).map((item) => text(item, 200)).filter(Boolean).slice(0, LIMITS.maxImages),
        },
        errors,
    };
}

/**
 * The menu: sections with their dishes. Ids already known are kept (with the
 * dish photo); new ones get an id from MongoDB. Empty dishes are dropped.
 * previous: the menu saved before (to keep photos).
 */
export function buildMenu(value, previous = []) {
    const errors = {};
    const photos = new Map(previous.flatMap((section) => section.dishes || []).filter((dish) => dish.photo?.path).map((dish) => [String(dish._id), dish.photo]));
    const known = new Set([...previous.map((section) => String(section._id)), ...previous.flatMap((section) => (section.dishes || []).map((dish) => String(dish._id)))]);
    const sections = (Array.isArray(value) ? value : []).slice(0, LIMITS.maxCategories + 1);
    if (sections.length > LIMITS.maxCategories) errors.menu = `Up to ${LIMITS.maxCategories} sections.`;
    let count = 0;
    const menu = sections.slice(0, LIMITS.maxCategories).map((section, sectionIndex) => {
        const id = isId(section?.id) && known.has(String(section.id)) ? { _id: String(section.id) } : {};
        const name = text(section?.name, 60);
        if (!name) errors[`menu.${sectionIndex}.name`] = "Name this section (e.g. Sandwiches, Drinks).";
        const dishes = (Array.isArray(section?.dishes) ? section.dishes : [])
            .filter((dish) => dish && (text(dish.name, 80) || number(dish.price) !== null))
            .map((dish, dishIndex) => {
                count += 1;
                const key = `menu.${sectionIndex}.dishes.${dishIndex}`;
                const dishId = isId(dish.id) && known.has(String(dish.id)) ? String(dish.id) : null;
                const sizes = (Array.isArray(dish.sizes) ? dish.sizes : [])
                    .map((size) => ({ name: text(size?.name, 30), price: price(size?.price) }))
                    .filter((size) => size.name || size.price !== null)
                    .slice(0, LIMITS.maxSizes);
                const item = {
                    ...(dishId ? { _id: dishId } : {}),
                    name: text(dish.name, 80),
                    description: text(dish.description, 300),
                    price: price(dish.price),
                    sizes,
                    available: dish.available === undefined ? true : yes(dish.available),
                    photo: dishId ? photos.get(dishId) || null : null,
                };
                if (item.name.length < 2) errors[`${key}.name`] = "Name this dish.";
                if (!sizes.length && (item.price === null || item.price < 0 || item.price > LIMITS.maxPrice)) errors[`${key}.price`] = "Enter the price.";
                sizes.forEach((size, sizeIndex) => {
                    if (!size.name || size.price === null || size.price < 0 || size.price > LIMITS.maxPrice) errors[`${key}.sizes.${sizeIndex}`] = "Each size needs a name and a price.";
                });
                if (sizes.length) item.price = Math.min(...sizes.map((size) => size.price ?? Infinity));
                return item;
            });
        return { ...id, name, dishes };
    });
    if (count > LIMITS.maxDishes) errors.menu = `Up to ${LIMITS.maxDishes} dishes.`;
    return { data: menu, errors, count };
}

/** The photos of dishes that are no longer in the menu (to delete). */
export function droppedDishPhotos(previous = [], next = []) {
    const kept = new Set(next.flatMap((section) => section.dishes || []).map((dish) => String(dish._id || "")));
    return previous.flatMap((section) => section.dishes || []).filter((dish) => dish.photo?.filename && !kept.has(String(dish._id))).map((dish) => dish.photo);
}
