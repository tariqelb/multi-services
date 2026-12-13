// src/Apps/Transporter/TransporterDescription.jsx
// /transporter/description — the Transporter service (coming soon): people
// with a truck, a van or a triporteur who move your luggage, furniture and
// goods from one place to another, in the city or from city to city.

import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Armchair, Bike, MapPinned, Package, Truck } from "lucide-react";

const features = [
    { icon: Armchair, key: "moving" },
    { icon: Truck, key: "vehicles" },
    { icon: MapPinned, key: "cityToCity" },
    { icon: Package, key: "goods" },
    { icon: Bike, key: "triporteur" },
];

export default function TransporterDescription() {
    const { t, i18n } = useTranslation();
    const isRTL = (i18n.resolvedLanguage || i18n.language || "en").startsWith("ar");

    return (
        <div dir={isRTL ? "rtl" : "ltr"} className="min-h-full bg-[#F5F7FB] p-4 sm:p-6 lg:p-8">
            <div className="mx-auto max-w-6xl">
                <div className="rounded-3xl bg-gradient-to-r from-sky-900 to-cyan-600 p-6 text-white sm:p-10">
                    <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15">
                        <Truck size={30} />
                    </div>
                    <div className="mb-3 inline-flex rounded-full bg-amber-300 px-3 py-1 text-xs font-bold text-amber-900">
                        {t("transporter.soon")}
                    </div>
                    <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-cyan-100">{t("transporter.brand")}</p>
                    <h1 className="mb-4 text-3xl font-bold sm:text-4xl">{t("transporter.heroTitle")}</h1>
                    <p className="max-w-2xl text-sm leading-7 text-cyan-50 sm:text-base">{t("transporter.heroDescription")}</p>
                </div>

                <section className="mt-8">
                    <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">{t("transporter.sectionTitle")}</h2>
                    <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {features.map((feature) => {
                            const Icon = feature.icon;
                            return (
                                <div key={feature.key} className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
                                        <Icon size={24} />
                                    </div>
                                    <h3 className="font-bold text-slate-900 dark:text-slate-100">{t(`transporter.features.${feature.key}.title`)}</h3>
                                    <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{t(`transporter.features.${feature.key}.description`)}</p>
                                </div>
                            );
                        })}
                    </div>
                </section>

                <section className="mt-8 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{t("transporter.meanwhileTitle")}</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{t("transporter.meanwhileText")}</p>
                    <div className="mt-4 flex flex-wrap gap-3">
                        <Link to="/driver/trips" className="rounded-xl bg-sky-700 px-4 py-2 text-sm font-bold text-white hover:bg-sky-800">
                            {t("transporter.sharedTrips")}
                        </Link>
                        <Link to="/daily-worker" className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
                            {t("transporter.dailyWorker")}
                        </Link>
                    </div>
                </section>
            </div>
        </div>
    );
}
