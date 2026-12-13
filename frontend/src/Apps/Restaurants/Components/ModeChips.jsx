// src/Apps/Restaurants/Components/ModeChips.jsx
// How clients eat there: Eat in, Takeaway, Delivery.

import { useTranslation } from "react-i18next";
import { Chip, Stack } from "@mui/material";
import RestaurantRoundedIcon from "@mui/icons-material/RestaurantRounded";
import ShoppingBagRoundedIcon from "@mui/icons-material/ShoppingBagRounded";
import DeliveryDiningRoundedIcon from "@mui/icons-material/DeliveryDiningRounded";

import { modeLabel } from "../restaurantFormat";

const ICONS = { dineIn: RestaurantRoundedIcon, takeaway: ShoppingBagRoundedIcon, delivery: DeliveryDiningRoundedIcon };

export default function ModeChips({ services = {}, size = "small" }) {
    const { t } = useTranslation();
    const modes = Object.keys(ICONS).filter((key) => services[key]);
    if (!modes.length) return null;
    return (
        <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap" }}>
            {modes.map((mode) => {
                const Icon = ICONS[mode];
                return <Chip key={mode} size={size} variant="outlined" icon={<Icon />} label={modeLabel(t, mode)} sx={{ fontWeight: 600, bgcolor: "background.paper" }} />;
            })}
        </Stack>
    );
}
