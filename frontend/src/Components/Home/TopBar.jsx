// src/Components/Home/TopBar.jsx
// Top bar: logo, language, notifications and the profile menu. The profile
// menu follows the page: a service's own pages (vehicles, daily worker), the
// real estate pages (default), or the main service (dashboard pages: global
// account, reviews, feedback, settings — see MAIN_MENU).
import axiosInstance from "../../api/axiosInstance";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    Menu,
    X,
    UserRound,
    Settings,
    LogOut,
    ChevronDown,
    Languages,
    Bell,
    Bookmark,
    Library,
    MessageSquare,
    BellRing,
    Star,
    CircleUserRound,
    LifeBuoy,
    LayoutDashboard,
    Users,
    Activity,
    ShieldCheck,
} from "lucide-react";

import logo from "../../assets/iconlogo.png";
import { getProfile } from "../../redux/actions/profile/profileAction";
import NotificationMenu from "../../Apps/Property/Notification/NotificationMenu";
import {
    connectSocket,
    disconnectSocket,
} from "../../Socket/Socket";
import { MAIN_MENU, isMainServicePath, serviceForPath } from "./serviceNavigation";
import { accessOf, isAdminPath } from "../Admin/adminSections";
import { forgetPushDevice, startPush } from "../../native/pushNotifications";
import { resumeLocationJobs, stopAllLocationJobs } from "../../native/backgroundLocation";

// Admin pages: the profile menu opens the admin panel's global pages (only
// the ones the user can access), then the account pages.
const ADMIN_MENU = [
    { path: "/admin", labelKey: "adminPanel.title", label: "Admin panel", icon: LayoutDashboard },
    { path: "/admin/users", section: "users", labelKey: "adminPanel.items.users", label: "Users", icon: Users },
    { path: "/admin/visits", section: "visits", labelKey: "adminPanel.items.visits", label: "Visits", icon: Activity },
    { path: "/admin/feedback", section: "feedback", labelKey: "sidebar.feedbackReviews", label: "Feedback Reviews", icon: MessageSquare },
    { path: "/admin/reviews", section: "reviewsModeration", labelKey: "reviews.admin.navItem", label: "Reviews", icon: Star },
    { path: "/admin/roles", section: "roles", labelKey: "adminPanel.items.roles", label: "Roles & access", icon: ShieldCheck },
    { path: "/account", labelKey: "topbar.myAccount", label: "My account", icon: CircleUserRound },
    { path: "/setting", labelKey: "topbar.settings", label: "Settings", icon: Settings },
];

export default function TopBar({ sidebarOpen, setSidebarOpen }) {
    const [profileOpen, setProfileOpen] = useState(false);
    const [languageOpen, setLanguageOpen] = useState(false);
    const [avatarError, setAvatarError] = useState(false);
    const [languageSaving, setLanguageSaving] = useState(false);

    const profileRef = useRef(null);
    const languageRef = useRef(null);
    const languageManuallyChanged = useRef(false);

    const dispatch = useDispatch();
    const navigate = useNavigate();
    const location = useLocation();

    // Each service has its own entries in the profile menu (its pages are
    // in its sidebar). Real estate pages keep the default menu.
    const service = serviceForPath(location.pathname);

    const { t, i18n } = useTranslation();

    // Normalize language codes such as en-US and fr-FR.
    const currentLanguage = (
        i18n.resolvedLanguage ||
        i18n.language ||
        "en"
    )
        .split("-")[0]
        .split("_")[0];

    const languages = [
        { code: "en", label: "English" },
        { code: "fr", label: "Français" },
        { code: "ar", label: "العربية" },
    ];

    // Authenticated user and profile.
    const user = useSelector(
        (state) =>
            state.auth?.user ??
            state.loginForm?.user ??
            null
    );

    const profile = useSelector((state) => state.profile);

    const isAuthenticated = Boolean(user);

    // Load profile when authenticated.
    useEffect(() => {
        if (isAuthenticated) {
            dispatch(getProfile());
        }
    }, [isAuthenticated, dispatch]);

    // Apply the language saved in the user's profile.
    useEffect(() => {
        if (!isAuthenticated || languageManuallyChanged.current) {
            return;
        }

        const savedLanguage =
            profile?.language ||
            profile?.user?.language;

        if (
            savedLanguage &&
            ["en", "fr", "ar"].includes(savedLanguage) &&
            savedLanguage !== currentLanguage
        ) {
            i18n.changeLanguage(savedLanguage);
        }
    }, [
        isAuthenticated,
        profile?.language,
        profile?.user?.language,
        currentLanguage,
        i18n,
    ]);

    // Change language immediately and save it to the backend.
    const handleLanguageChange = async (language) => {
        if (languageSaving) return;

        if (language === currentLanguage) {
            setLanguageOpen(false);
            return;
        }

        const previousLanguage = currentLanguage;

        // Prevent the profile effect from restoring an old language.
        languageManuallyChanged.current = true;

        setLanguageSaving(true);
        setLanguageOpen(false);

        try {
            // Update translations immediately.
            await i18n.changeLanguage(language);

            // Persist the selected language.
            if (isAuthenticated) {
                try {
                    await axiosInstance.patch(
                        "/profile/me/language",
                        { language }
                    );
                } catch (error) {
                    console.error(
                        "Could not save language preference:",
                        error.response?.data?.message ||
                        error.message
                    );

                    // Keep the selected language even if saving fails.
                }
            }
        } catch (error) {
            console.error("Language change failed:", error);

            languageManuallyChanged.current = false;

            try {
                await i18n.changeLanguage(previousLanguage);
            } catch (restoreError) {
                console.error(
                    "Could not restore previous language:",
                    restoreError
                );
            }
        } finally {
            setLanguageSaving(false);
        }
    };

    // Android app: push notifications once signed in.
    useEffect(() => {
        if (isAuthenticated) startPush(navigate);
    }, [isAuthenticated, navigate]);

    // Android app: restart the background location jobs that were on
    // (online driver, ride in progress, available delivery man).
    useEffect(() => {
        if (isAuthenticated) resumeLocationJobs();
    }, [isAuthenticated]);

    // Socket connection.
    useEffect(() => {
        if (isAuthenticated) {
            connectSocket();
        } else {
            disconnectSocket();
        }

        return () => {
            disconnectSocket();
        };
    }, [isAuthenticated]);

    // User information.
    const firstName =
        profile?.firstName ||
        user?.firstName ||
        "";

    const lastName =
        profile?.lastName ||
        user?.lastName ||
        "";

    const displayName =
        [firstName, lastName]
            .filter(Boolean)
            .join(" ") ||
        user?.name ||
        user?.email ||
        t("topbar.user");

    const initials =
        [firstName, lastName]
            .filter(Boolean)
            .map((name) => name.trim().charAt(0))
            .join("")
            .toUpperCase() ||
        displayName.charAt(0).toUpperCase();

    const email = profile?.email || user?.email || "";

    const role =
        user?.role ||
        profile?.role ||
        t("topbar.member");

    const avatar =
        profile?.profileImage ||
        user?.profileImage ||
        user?.avatar ||
        user?.profilePicture ||
        "";

    // Support Base64, Blob, external URLs and backend paths.
    const getAvatarUrl = (image) => {
        if (!image) return "";

        const imagePath =
            typeof image === "string"
                ? image.trim()
                : image?.url || image?.path || "";

        if (!imagePath) return "";

        if (
            imagePath.startsWith("data:image/") ||
            imagePath.startsWith("blob:")
        ) {
            return imagePath;
        }

        if (/^https?:\/\//i.test(imagePath)) {
            return imagePath;
        }

        const apiBaseUrl =
            import.meta.env.VITE_API_URL ||
            axiosInstance.defaults.baseURL ||
            "";

        try {
            const backendOrigin = new URL(
                apiBaseUrl,
                window.location.origin
            ).origin;

            return `${backendOrigin}/${imagePath.replace(/^\/+/, "")}`;
        } catch (error) {
            console.error(
                "Invalid profile image URL:",
                error
            );

            return "";
        }
    };

    const avatarUrl = getAvatarUrl(avatar);

    // Reset avatar error when the image changes.
    useEffect(() => {
        setAvatarError(false);
    }, [avatarUrl]);

    // Close menus when clicking outside or pressing Escape.
    useEffect(() => {
        const handlePointerDown = (event) => {
            const path = event.composedPath?.() || [];

            const clickedInsideProfile =
                profileRef.current &&
                (
                    profileRef.current.contains(event.target) ||
                    path.includes(profileRef.current)
                );

            const clickedInsideLanguage =
                languageRef.current &&
                (
                    languageRef.current.contains(event.target) ||
                    path.includes(languageRef.current)
                );

            if (!clickedInsideProfile) {
                setProfileOpen(false);
            }

            if (!clickedInsideLanguage) {
                setLanguageOpen(false);
            }
        };

        const handleEscape = (event) => {
            if (event.key === "Escape") {
                setProfileOpen(false);
                setLanguageOpen(false);
            }
        };

        document.addEventListener(
            "pointerdown",
            handlePointerDown
        );

        document.addEventListener(
            "keydown",
            handleEscape
        );

        return () => {
            document.removeEventListener(
                "pointerdown",
                handlePointerDown
            );

            document.removeEventListener(
                "keydown",
                handleEscape
            );
        };
    }, []);

    // Logout.
    const handleLogout = async () => {
        setProfileOpen(false);

        try {
            // Android app: this phone stops receiving this account's pushes.
            await forgetPushDevice();
            await stopAllLocationJobs();
            await axiosInstance.post("/auth/logout");
        } catch (error) {
            console.error(
                "Logout request failed:",
                error.response?.data?.message ||
                error.message
            );
        } finally {
            disconnectSocket();

            dispatch({ type: "LOGOUT" });

            navigate("/login", { replace: true });
        }
    };

    // Profile menu: the same entries in every service, opening the pages of
    // the current service (vehicles: /vehicles/...; real estate by default).
    const menu = {
        profile: "/profile",
        publication: "/mypublication",
        saved: "/saved",
        alert: "/alert",
        ...(service?.menu || {}),
    };

    const MAIN_ICONS = { account: CircleUserRound, notifications: Bell, reviews: Star, feedback: MessageSquare, settings: Settings, help: LifeBuoy };

    // Main service (Overview, About pages, Settings...): global entries, not
    // the pages of one service.
    const adminAccess = accessOf(user);
    const menuItems = isAdminPath(location.pathname)
        ? ADMIN_MENU.filter((item) => !item.section || adminAccess.can(item.section)).map((item) => ({ label: t(item.labelKey, item.label), path: item.path, icon: item.icon }))
        : isMainServicePath(location.pathname)
        ? MAIN_MENU.map((item) => ({ label: t(item.labelKey, item.label), path: item.path, icon: MAIN_ICONS[item.icon] || UserRound }))
        : [
        { label: t("topbar.myProfile"), path: menu.profile, icon: UserRound },
        { label: t("topbar.notification"), path: "/notificationpage", icon: Bell },
        { label: t("topbar.myPublication"), path: menu.publication, icon: Library },
        { label: t("topbar.saved"), path: menu.saved, icon: Bookmark },
        { label: t("topbar.feedback", "Feedback"), path: "/feedback", icon: MessageSquare },
        { label: t("topbar.alert", "Alert"), path: menu.alert, icon: BellRing },
        { label: t("topbar.settings"), path: "/setting", icon: Settings },
        // A service can hide an entry it does not have (path null).
    ].filter((item) => item.path);


    return (
        <header className="sticky top-0 z-[60] flex h-16 w-full shrink-0 items-center justify-between border-b border-slate-200 bg-white px-2 sm:px-4 md:px-6 dark:border-slate-700 dark:bg-slate-900">

            {/* Brand and mobile sidebar button */}
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
                <button
                    type="button"
                    data-sidebar-toggle
                    onClick={() =>
                        setSidebarOpen((open) => !open)
                    }
                    aria-label={
                        sidebarOpen
                            ? "Close sidebar"
                            : "Open sidebar"
                    }
                    aria-expanded={sidebarOpen}
                    className="shrink-0 rounded-[10px] p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 md:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                    {sidebarOpen ? (
                        <X size={20} />
                    ) : (
                        <Menu size={20} />
                    )}
                </button>

                <Link
                    to="/"
                    className="flex min-w-0 items-center gap-2 sm:gap-3"
                >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[#0B2E5C] shadow-sm dark:bg-slate-100">
                        <img
                            src={logo}
                            alt="MultiService logo"
                            className="h-full w-full object-contain"
                        />
                    </div>

                    <span className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-xl dark:text-slate-100">
                        MultiServices
                    </span>
                </Link>
            </div>

            {/* Language, notifications and user profile */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-3 md:gap-4">

                {/* Language selector (tablets and computers; on phones it is in the profile menu) */}
                <div
                    ref={languageRef}
                    className="relative hidden sm:block"
                >
                    <button
                        type="button"
                        onClick={() => {
                            setProfileOpen(false);
                            setLanguageOpen((open) => !open);
                        }}
                        aria-label={t("language.change", "Change language")}
                        aria-expanded={languageOpen}
                        aria-haspopup="menu"
                        className="flex items-center gap-1.5 rounded-[10px] px-2 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:gap-2 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                        <Languages size={19} />

                        <span className="uppercase">
                            {currentLanguage}
                        </span>

                        <ChevronDown
                            size={14}
                            className={`transition-transform${
                                languageOpen ? "rotate-180" : ""
                            }`}
                        />
                    </button>

                    {languageOpen && (
                        <div
                            role="menu"
                            aria-label={t("language.select", "Select language")}
                            onPointerDown={(event) =>
                                event.stopPropagation()
                            }
                            className="absolute end-0 z-[70] mt-2 w-36 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                        >
                            {languages.map((language) => {
                                const selected =
                                    currentLanguage === language.code;

                                return (
                                    <button
                                        key={language.code}
                                        type="button"
                                        role="menuitemradio"
                                        aria-checked={selected}
                                        disabled={languageSaving}
                                        onClick={() =>
                                            handleLanguageChange(
                                                language.code
                                            )
                                        }
                                        className={`flex w-full items-center justify-between px-4 py-2.5 text-sm transition-colors hover:bg-slate-50 disabled:cursor-wait disabled:opacity-50 dark:hover:bg-slate-800${
                                            selected
                                                ? "bg-blue-50 font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                                                : "text-slate-700 dark:text-slate-300"
                                        }`}
                                    >
                                        <span>
                                            {language.label}
                                        </span>

                                        {selected && (
                                            <span className="text-blue-600">
                                                ✓
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Notifications */}
                {isAuthenticated && <NotificationMenu />}

                {/* User profile */}
                <div
                    ref={profileRef}
                    className="relative border-s border-slate-200 ps-2 sm:ps-3 md:ps-4 dark:border-slate-700"
                >
                    <button
                        type="button"
                        onClick={() => {
                            setSidebarOpen(false);
                            setLanguageOpen(false);
                            setProfileOpen((open) => !open);
                        }}
                        aria-expanded={profileOpen}
                        aria-haspopup="menu"
                        className="flex items-center gap-1.5 rounded-[10px] p-1 transition-colors hover:bg-slate-100 sm:gap-3 sm:p-1.5 dark:hover:bg-slate-800"
                    >
                        {avatarUrl && !avatarError ? (
                            <img
                                src={avatarUrl}
                                alt={`${displayName}'s profile`}
                                className="h-8 w-8 shrink-0 rounded-full object-cover sm:h-9 sm:w-9"
                                onError={() => {
                                    console.error(
                                        "Failed to load profile image:",
                                        avatarUrl
                                    );

                                    setAvatarError(true);
                                }}
                            />
                        ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0B2E5C] text-sm font-semibold text-white sm:h-9 sm:w-9">
                                {initials}
                            </div>
                        )}

                        <div className="hidden max-w-36 text-start leading-tight sm:block">
                            <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-200">
                                {displayName}
                            </p>

                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                {role}
                            </p>
                        </div>

                        <ChevronDown
                            size={16}
                            className={`hidden shrink-0 text-slate-500 transition-transform sm:block dark:text-slate-400${
                                profileOpen ? "rotate-180" : ""
                            }`}
                        />
                    </button>

                    {profileOpen && (
                        <div
                            role="menu"
                            className="absolute end-0 mt-3 max-h-[calc(100dvh-5rem)] w-[min(16rem,calc(100vw-1rem))] overflow-y-auto rounded-xl border border-slate-200 bg-white py-2 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                        >
                            <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                                <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                                    {displayName}
                                </p>

                                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                    {email}
                                </p>
                            </div>

                            {/* Phones: the language is chosen here (no room in the top bar). */}
                            <div className="border-b border-slate-100 px-4 py-3 sm:hidden dark:border-slate-800">
                                <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                    <Languages size={14} />
                                    {t("language.title", "Language")}
                                </p>
                                <div
                                    role="radiogroup"
                                    aria-label={t("language.select", "Select language")}
                                    className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
                                >
                                    {languages.map((language) => {
                                        const selected = currentLanguage === language.code;
                                        return (
                                            <button
                                                key={language.code}
                                                type="button"
                                                role="radio"
                                                aria-checked={selected}
                                                disabled={languageSaving}
                                                onClick={() => handleLanguageChange(language.code)}
                                                className={`truncate rounded-md px-1 py-1.5 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-50${
                                                    selected ? "bg-white text-blue-700 shadow-sm dark:bg-slate-900 dark:text-blue-300" : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                                                }`}
                                            >
                                                {language.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="py-2">
                                {menuItems.map(
                                    ({
                                        label,
                                        path,
                                        icon: Icon,
                                    }) => (
                                        <Link
                                            key={path}
                                            to={path}
                                            role="menuitem"
                                            onClick={() =>
                                                setProfileOpen(false)
                                            }
                                            className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-50 hover:text-blue-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                                        >
                                            <Icon size={18} />
                                            {label}
                                        </Link>
                                    )
                                )}
                            </div>

                            <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                                <button
                                    type="button"
                                    role="menuitem"
                                    onClick={handleLogout}
                                    className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-red-600 transition-colors hover:bg-red-50 dark:hover:bg-red-950/40"
                                >
                                    <LogOut size={18} />
                                    {t("topbar.logout")}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}
