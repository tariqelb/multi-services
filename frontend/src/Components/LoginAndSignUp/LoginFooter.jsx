// Small footer of the login page: the public pages, readable without an account.

import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { getInfoContent } from "../Info/infoContent";
import { getDiscoverContent } from "../Info/discoverContent";

export default function LoginFooter() {
    const { i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language;
    const info = getInfoContent(language);
    const discover = getDiscoverContent(language);

    const links = [
        ["/services", discover.nav.services],
        ["/about", info.nav.about],
        ["/contact", info.nav.contact],
        ["/privacy", info.nav.privacy],
        ["/terms", info.nav.terms],
    ];

    return (
        <footer className="w-full border-t border-white/40 bg-white/80 px-4 py-4 backdrop-blur-md">
            <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 md:flex-row md:justify-between">
                <nav className="flex flex-wrap items-center justify-center gap-x-1 gap-y-1">
                    {links.map(([to, label]) => (
                        <Link
                            key={to}
                            to={to}
                            className="rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-700 no-underline transition hover:bg-white hover:text-[#2563EB]"
                        >
                            {label}
                        </Link>
                    ))}
                </nav>
                <p className="m-0 text-center text-xs text-slate-500">
                    © {new Date().getFullYear()} MultiServices · {discover.loginFooter.rights}
                </p>
            </div>
        </footer>
    );
}
