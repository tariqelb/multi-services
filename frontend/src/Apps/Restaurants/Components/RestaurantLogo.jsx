// src/Apps/Restaurants/Components/RestaurantLogo.jsx
// The logo of a restaurant, or its initials on a red square.

import BusinessLogo from "../../../Components/Business/BusinessLogo";
import { COLOR } from "../restaurantFormat";

export default function RestaurantLogo({ restaurant, size = 48, sx }) {
    return <BusinessLogo item={restaurant} color={COLOR} size={size} sx={sx} />;
}
