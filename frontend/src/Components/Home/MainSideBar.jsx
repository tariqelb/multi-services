
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import {
    LayoutDashboard,
    House,
    CarFront,
    HardHat,
    CarTaxiFront,
    Truck,
    Building2,
    UtensilsCrossed,
    ShieldCheck,
} from "lucide-react";

import DeliveryRiderIcon from "../ui/icons/DeliveryRiderIcon";

import { isAdminPath, useAdminAccess } from "../Admin/adminSections";
import { isDashboardPath } from "../Dashboard/dashboardNavigation";

// A delivery man on his scooter with the delivery box on the back (same
// line style as the other lucide icons of the bar).
function DeliveryManIcon({ size = 20, strokeWidth = 2, ...props }) {
    return <DeliveryRiderIcon size={size + 2} strokeWidth={strokeWidth * 0.9} {...props} />;
}

const services = [
    {
        id: "main",
        label: "MultiServices",
        path: "/",
        icon: LayoutDashboard,
        paths: ["/"],
        exact: true,
    },
    {
        id: "property",
        label: "Property",
        path: "/properties",
        icon: House,
        paths: [
            "/properties",
            "/property",
            "/furnishedproperties",
            "/establishments",
            "/roommates",
            "/findbymap",
            "/search",
            "/reviews",
            "/externalListings",
            "/requests",
        ],
    },
    {
        id: "vehicles",
        label: "Vehicles",
        path: "/vehicles",
        icon: CarFront,
        paths: ["/vehicles", "/motos"],
    },
    {
        id: "daily-worker",
        label: "Daily Worker",
        path: "/daily-worker",
        icon: HardHat,
        paths: ["/daily-worker"],
    },
    {
        id: "driver",
        label: "Taxi Driver",
        path: "/driver",
        icon: CarTaxiFront,
        paths: ["/driver"],
    },
    {
        // Luggage, furniture and goods moved by a tricycle, a van or a truck.
        id: "transporter",
        label: "Transporter",
        path: "/transporter",
        icon: Truck,
        paths: ["/transporter"],
    },
    {
        id: "delivery-man",
        label: "Delivery Man",
        path: "/delivery-man",
        icon: DeliveryManIcon,
        paths: ["/delivery-man"],
    },
    {
        id: "services-companies",
        label: "Services & Companies",
        path: "/services-companies",
        icon: Building2,
        paths: ["/services-companies"],
    },
    {
        id: "restaurants",
        label: "Snacks & Restaurants",
        path: "/restaurants",
        icon: UtensilsCrossed,
        paths: ["/restaurants"],
    },
];

export default function MainSideBar() {
    const { t } = useTranslation();
    const location = useLocation();
    const navigate = useNavigate();

    const currentPath = location.pathname;

    // Admin panel: admins and team members with at least one section.
    const access = useAdminAccess();
    const adminActive = isAdminPath(currentPath);

    const isServiceActive = (service) => {
        if (adminActive) return false;

        // Dashboard: home, about pages and the pages shared by every service.
        if (service.exact) {
            return isDashboardPath(currentPath);
        }

        return service.paths.some(
            (path) =>
                currentPath === path ||
                currentPath.startsWith(`${path}/`)
        );
    };

    return (
        <aside
            className="
                relative z-30
                flex h-[60px] w-full shrink-0
                box-border
                overflow-hidden
                bg-[#0B2E5C]
                dark:bg-linear-to-b dark:from-[#0A1C3C] dark:to-[#071430]
                shadow-sm

                md:sticky md:top-16
                md:h-[calc(100vh-4rem)]
                md:w-[72px]
                md:min-w-[72px]
                md:flex-col
                md:overflow-visible
            "
            aria-label={t("navigation.mainServices", "Main services navigation")}
        >
            <nav
                className="
                    flex h-full w-full min-w-0
                    flex-row items-center
                    justify-start gap-1
                    overflow-x-auto
                    px-2

                    md:flex-col
                    md:justify-start
                    md:gap-3
                    md:overflow-visible
                    md:px-0
                    md:py-4
                "
                style={{
                    scrollbarWidth: "none",
                }}
            >
                {services.map((service) => {
                    const Icon = service.icon;
                    const active = isServiceActive(service);
                    const label = t(`mainSidebar.${service.id}`, service.label);

                    return (
                        <button
                            key={service.id}
                            type="button"
                            aria-label={label}
                            aria-current={active ? "page" : undefined}
                            onClick={() => navigate(service.path)}
                            className={`
                                group relative
                                flex h-11 w-11 min-w-11 shrink-0
                                items-center justify-center
                                rounded-[13px]
                                transition-all duration-200

                                md:h-[50px] md:w-[50px] md:min-w-[50px] md:rounded-[15px]

                                ${
                                    active
                                        ? "bg-white text-[#0B2E5C] shadow-md dark:bg-[#2563EB] dark:text-white dark:shadow-[0_4px_14px_rgba(37,99,235,0.45)]"
                                        : "text-white/75 hover:bg-white/15 hover:text-white dark:text-[#A8BBD6] dark:hover:bg-white/10"
                                }
                            `}
                        >
                            <Icon
                                size={20}
                                strokeWidth={active ? 2.4 : 1.9}
                            />

                            {/* Desktop tooltip */}
                            <span
                                className="
                                    pointer-events-none absolute
                                    start-full top-1/2 z-50 ms-3
                                    hidden -translate-y-1/2 translate-x-1
                                    whitespace-nowrap rounded-lg
                                    bg-slate-900 px-3 py-2
                                    text-xs font-medium text-white
                                    opacity-0 shadow-lg
                                    transition-all duration-200
                                    group-hover:translate-x-0
                                    group-hover:opacity-100

                                    md:block
                                "
                            >
                                {label}
                            </span>
                        </button>
                    );
                })}

                {/* Admin panel (bottom of the bar on desktop) */}
                {access.hasPanel && (
                    <button
                        type="button"
                        aria-label={t("adminPanel.title", "Admin panel")}
                        aria-current={adminActive ? "page" : undefined}
                        onClick={() => navigate(access.firstPath || "/admin")}
                        className={`
                            group relative
                            flex h-11 w-11 min-w-11 shrink-0
                            items-center justify-center
                            rounded-[13px]
                            transition-all duration-200
                            ms-auto md:ms-0 md:mt-auto
                            md:h-[50px] md:w-[50px] md:min-w-[50px] md:rounded-[15px]
                            border
                            ${
                                adminActive
                                    ? "border-white bg-white text-[#0B2E5C] shadow-md dark:border-[#2563EB] dark:bg-[#2563EB] dark:text-white"
                                    : "border-white/20 text-amber-300 hover:bg-white/15 hover:text-amber-200"
                            }
                        `}
                    >
                        <ShieldCheck size={20} strokeWidth={adminActive ? 2.4 : 1.9} />

                        {/* Desktop tooltip */}
                        <span
                            className="
                                pointer-events-none absolute
                                start-full top-1/2 z-50 ms-3
                                hidden -translate-y-1/2 translate-x-1
                                whitespace-nowrap rounded-lg
                                bg-slate-900 px-3 py-2
                                text-xs font-medium text-white
                                opacity-0 shadow-lg
                                transition-all duration-200
                                group-hover:translate-x-0
                                group-hover:opacity-100
                                md:block
                            "
                        >
                            {t("adminPanel.title", "Admin panel")}
                        </span>
                    </button>
                )}
            </nav>
        </aside>
    );
}
