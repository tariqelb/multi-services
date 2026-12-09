// backend/apps/courier/controllers/addressController.js
//
// Saved addresses of a client, to fill a delivery request in one tap.
//
//   GET    /api/courier/addresses          mine (most used first)
//   POST   /api/courier/addresses          { label, name, city, address, lat, lng, contactName, contactPhone }
//   PUT    /api/courier/addresses/:id
//   DELETE /api/courier/addresses/:id
//   POST   /api/courier/addresses/:id/used  remember it was just used (sort order)

import mongoose from "mongoose";

import DeliveryAddress from "../models/DeliveryAddress.js";
import { LIMITS } from "../utils/deliveryOptions.js";
import { buildAddress } from "../utils/deliveryValidation.js";

const isId = (value) => mongoose.isValidObjectId(value);
const notFound = (res) => res.status(404).json({ success: false, message: "Address not found." });

export const toAddressView = (item) => ({
    id: String(item._id),
    label: item.label || "other",
    name: item.name || "",
    city: item.city,
    address: item.address || "",
    lat: item.lat ?? null,
    lng: item.lng ?? null,
    contactName: item.contactName || "",
    contactPhone: item.contactPhone || "",
});

export async function listAddresses(req, res) {
    try {
        const items = await DeliveryAddress.find({ userId: req.user.userId }).sort({ lastUsedAt: -1, updatedAt: -1 }).limit(LIMITS.maxAddresses).lean();
        return res.status(200).json({ success: true, addresses: items.map(toAddressView), max: LIMITS.maxAddresses });
    } catch (error) {
        console.error("[Courier] Addresses error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your addresses." });
    }
}

export async function createAddress(req, res) {
    try {
        const { data, errors } = buildAddress(req.body || {});
        if (Object.keys(errors).length) return res.status(400).json({ success: false, errors, message: "Please check the address." });
        const count = await DeliveryAddress.countDocuments({ userId: req.user.userId });
        if (count >= LIMITS.maxAddresses) {
            return res.status(400).json({ success: false, code: "TOO_MANY_ADDRESSES", message: `You can save up to ${LIMITS.maxAddresses} addresses: delete one first.` });
        }
        const item = await DeliveryAddress.create({ ...data, userId: req.user.userId, lastUsedAt: new Date() });
        return res.status(201).json({ success: true, address: toAddressView(item) });
    } catch (error) {
        console.error("[Courier] Address create error:", error);
        return res.status(500).json({ success: false, message: "Unable to save the address." });
    }
}

export async function updateAddress(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const { data, errors } = buildAddress(req.body || {});
        if (Object.keys(errors).length) return res.status(400).json({ success: false, errors, message: "Please check the address." });
        const item = await DeliveryAddress.findOneAndUpdate({ _id: req.params.id, userId: req.user.userId }, { $set: data }, { returnDocument: "after" }).lean();
        if (!item) return notFound(res);
        return res.status(200).json({ success: true, address: toAddressView(item) });
    } catch (error) {
        console.error("[Courier] Address update error:", error);
        return res.status(500).json({ success: false, message: "Unable to save the address." });
    }
}

export async function deleteAddress(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const result = await DeliveryAddress.deleteOne({ _id: req.params.id, userId: req.user.userId });
        if (!result.deletedCount) return notFound(res);
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Courier] Address delete error:", error);
        return res.status(500).json({ success: false, message: "Unable to delete the address." });
    }
}

export async function markAddressUsed(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        await DeliveryAddress.updateOne({ _id: req.params.id, userId: req.user.userId }, { $set: { lastUsedAt: new Date() } });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Courier] Address used error:", error);
        return res.status(500).json({ success: false });
    }
}
