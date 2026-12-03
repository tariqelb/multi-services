// src/Components/Profile/Portfolio/UserPortfolio.jsx
// The portfolio of a person on a public page (read only). Nothing is shown
// when the person has no article or video.
//   <UserPortfolio api="/driver/portfolio" userId={driver.userId} title="..." />

import { useEffect, useState } from "react";
import { Paper, Stack, Typography } from "@mui/material";
import PhotoLibraryOutlinedIcon from "@mui/icons-material/PhotoLibraryOutlined";

import axiosInstance from "../../../api/axiosInstance";
import PortfolioSection from "./PortfolioSection";

export default function UserPortfolio({ api, userId, title }) {
    const [items, setItems] = useState(null);

    useEffect(() => {
        if (!userId) return undefined;
        let cancelled = false;
        axiosInstance
            .get(`${api}/user/${userId}`)
            .then(({ data }) => !cancelled && setItems(data.items || []))
            .catch(() => !cancelled && setItems([]));
        return () => {
            cancelled = true;
        };
    }, [api, userId]);

    if (!items?.length) return null;
    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
                <PhotoLibraryOutlinedIcon color="primary" />
                <Typography sx={{ fontWeight: 800 }}>{title}</Typography>
            </Stack>
            <PortfolioSection api={api} items={items} />
        </Paper>
    );
}
