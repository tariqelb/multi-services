// /home/tariq/multi-services/app/frontend/src/Components/Home/MiddleContent.jsx


import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import { Fragment } from "react";
import PageLayout from "./PageLayout";

import {
    Box,
    Typography,
    Grid,
    Card,
    CardActionArea,
    CardContent,
    CardMedia,
    Chip,
} from "@mui/material";

import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import propertiesImage from "../../assets/properties.jpg";
import carsImage from "../../assets/cars.jpg";
import servicesImage from "../../assets/services.jpg";
import restaurantsImage from "../../assets/restaurants.jpg";
import deliveryManImage from "../../assets/delivery-man.jpg";
// Daily worker card: workers of several trades at work.
import dailyWorkerImage from "../../assets/daily-workers.jpg";
// Transporter: a truck on the road.
import transporterImage from "../../assets/transporter.jpg";
import driverImage from "../../assets/driver.jpg";

export default function MiddleContent({ activeNav }) {
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();

    const currentLanguage = (
        i18n.resolvedLanguage ||
        i18n.language ||
        "en"
    )
        .split("-")[0]
        .split("_")[0];

    const isRTL = currentLanguage === "ar";

    // The services of the platform, in this order everywhere (main bar, About
    // pages, footer). Each one uses the same destination as MainSideBar;
    // "Coming soon" ones open their presentation page.
    const services = [
        { key: "properties", image: propertiesImage, path: "/properties", available: true },
        { key: "cars", image: carsImage, path: "/vehicles", available: true },
        { key: "dailyWorker", image: dailyWorkerImage, path: "/daily-worker", available: true },
        { key: "driver", image: driverImage, path: "/driver", available: true },
        { key: "transporter", image: transporterImage, path: "/transporter", available: true },
        { key: "deliveryMan", image: deliveryManImage, path: "/delivery-man", available: true },
        { key: "services", image: servicesImage, path: "/services-companies", available: true },
        { key: "restaurants", image: restaurantsImage, path: "/restaurants", available: true },
    ];

    const handleCardClick = (service) => {
        if (service.path) {
            navigate(service.path);
        }
    };

    return (
        <Box dir={isRTL ? "rtl" : "ltr"} sx={{ width: "100%", maxWidth: "100%", minWidth: 0, overflowX: "hidden",}}>
            <PageLayout
            icon={<DashboardOutlinedIcon />}
                title={t("middleContent.overview", {
                    section: activeNav,
                })}
                subtitle={t("middleContent.subtitle")}
            >
                <Grid
                    container
                    spacing={{
                        xs: 2,
                        sm: 2.5,
                        md: 3,
                    }}
                    sx={{
                        width: "100%",
                        maxWidth: "100%",
                        mx: 0,
                        alignItems: "stretch",
                    }}
                >
                    {services.map((service, index) => (
                        <Fragment key={service.key}>
                        {/* The services coming soon start a new row with their title. */}
                        {!service.available && services[index - 1]?.available && (
                            <Grid size={12}>
                                <Typography sx={{ fontWeight: 800, fontSize: { xs: 17, md: 19 }, mt: { xs: 1, md: 1.5 } }}>
                                    {t("middleContent.comingSoonTitle")}
                                </Typography>
                                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                    {t("middleContent.comingSoonSubtitle")}
                                </Typography>
                            </Grid>
                        )}
                        <Grid
                            // Open services: 2 in a row, 3 on large screens; coming soon: 3.
                            size={
                                service.available
                                    ? {
                                          xs: 12,
                                          // A last card alone on its row takes the whole row.
                                          sm: index === services.length - 1 && services.length % 2 === 1 ? 12 : 6,
                                          lg: index === services.length - 1 && services.length % 3 === 1 ? 12 : 4,
                                      }
                                    : { xs: 12, sm: 6, md: 4 }
                            }
                            sx={{
                                display: "flex",
                                minWidth: 0,
                            }}
                        >
                            <Card
                                sx={{
                                    borderRadius: "16px",
                                    boxShadow: "none",
                                    border: "1px solid var(--ms-E2E8F0)",
                                    overflow: "hidden",
                                    width: "100%",
                                    minWidth: 0,
                                    display: "flex",
                                    flexDirection: "column",
                                    position: "relative",

                                    "&:hover .hover-media": {
                                        filter: "blur(4px) brightness(0.4)",
                                        transform: "scale(1.05)",
                                    },

                                    "&:hover .hover-details": {
                                        opacity: 1,
                                        transform: "translateY(0)",
                                    },
                                }}
                            >
                                <CardActionArea
                                    onClick={() => handleCardClick(service)}
                                    sx={{
                                        height: "100%",
                                        display: "flex",
                                        flexDirection: "column",
                                        alignItems: "stretch",
                                        justifyContent: "flex-start",
                                        minWidth: 0,
                                    }}
                                >
                                    {/* Image container */}
                                    <Box
                                        sx={{
                                            position: "relative",
                                            height: {
                                                xs: 190,
                                                sm: 210,
                                                md: 230,
                                                lg: 240,
                                            },
                                            width: "100%",
                                            overflow: "hidden",
                                            flexShrink: 0,
                                        }}
                                    >
                                        <CardMedia
                                            component="img"
                                            image={service.image}
                                            alt={t(
                                                `middleContent.services.${service.key}.title`
                                            )}
                                            className="hover-media"
                                            sx={{
                                                height: "100%",
                                                width: "100%",
                                                objectFit: "cover",
                                                transition:
                                                    "all 0.4s ease-in-out",
                                            }}
                                        />

                                        {/* Coming soon badge */}
                                        {!service.available && (
                                            <Chip
                                                label={t(
                                                    "middleContent.comingSoon"
                                                )}
                                                size="small"
                                                sx={{
                                                    position: "absolute",
                                                    top: 14,
                                                    insetInlineStart: 14,
                                                    zIndex: 3,
                                                    height: 28,
                                                    bgcolor: "tint.FEF3C7",
                                                    color: "tintText.92400E",
                                                    fontWeight: 700,
                                                    fontSize: "0.75rem",
                                                    borderRadius: "7px",
                                                    boxShadow:
                                                        "0 2px 8px rgba(0,0,0,0.12)",
                                                }}
                                            />
                                        )}

                                        {/* Hover overlay details */}
                                        <Box
                                            className="hover-details"
                                            sx={{
                                                position: "absolute",
                                                inset: 0,
                                                p: {
                                                    xs: 2,
                                                    sm: 3,
                                                    md: 4,
                                                },
                                                display: "flex",
                                                flexDirection: "column",
                                                justifyContent: "center",
                                                alignItems: "center",
                                                textAlign: "center",
                                                backgroundColor:
                                                    "rgba(0, 0, 0, 0.6)",
                                                opacity: 0,
                                                transform: "translateY(10px)",
                                                transition:
                                                    "all 0.4s ease-in-out",
                                                zIndex: 2,
                                            }}
                                        >
                                            <Typography
                                                variant="body1"
                                                sx={{
                                                    color: "#ffffff",
                                                    fontWeight: 500,
                                                    lineHeight: 1.6,
                                                    fontSize: {
                                                        xs: "0.8rem",
                                                        sm: "0.875rem",
                                                        md: "1rem",
                                                    },
                                                }}
                                            >
                                                {t(
                                                    `middleContent.services.${service.key}.details`
                                                )}
                                            </Typography>
                                        </Box>
                                    </Box>

                                    {/* Content section */}
                                    <CardContent
                                        sx={{
                                            width: "100%",
                                            minWidth: 0,
                                            bgcolor: "background.paper",
                                            p: {
                                                xs: 2,
                                                sm: 2.5,
                                                md: 3.5,
                                            },
                                            height: {
                                                xs: 115,
                                                sm: 120,
                                                md: 130,
                                            },
                                            display: "flex",
                                            flexDirection: "column",
                                            justifyContent: "center",
                                            boxSizing: "border-box",

                                            "&:last-child": {
                                                pb: {
                                                    xs: 2,
                                                    sm: 2.5,
                                                    md: 3.5,
                                                },
                                            },
                                        }}
                                    >
                                        <Typography
                                            variant="h6"
                                            sx={{
                                                fontWeight: 700,
                                                color: "neutral.900",
                                                fontSize: {
                                                    xs: "1rem",
                                                    sm: "1.05rem",
                                                    md: "1.15rem",
                                                },
                                                overflowWrap: "anywhere",
                                                textAlign: "start",
                                            }}
                                        >
                                            {t(
                                                `middleContent.services.${service.key}.title`
                                            )}
                                        </Typography>

                                        <Typography
                                            variant="body2"
                                            sx={{
                                                color: "neutral.500",
                                                mt: 0.5,
                                                fontSize: {
                                                    xs: "0.8rem",
                                                    sm: "0.875rem",
                                                },
                                                overflowWrap: "anywhere",
                                                textAlign: "start",
                                            }}
                                        >
                                            {t(
                                                `middleContent.services.${service.key}.description`
                                            )}
                                        </Typography>
                                    </CardContent>
                                </CardActionArea>
                            </Card>
                        </Grid>
                        </Fragment>
                    ))}
                </Grid>
            </PageLayout>
        </Box>
    );
}
