// src/Apps/DailyWorker/Admin/Statistics/useStatLabels.js
//
// Names shown in Daily worker › Statistics: the statistics return ids
// ("plumber", "scaffolding", "whatsapp"...), the charts show the label of
// the user's language.

import { useCallback } from "react";
import { useTranslation } from "react-i18next";

import { labelOf, langOf, tradeOf, useWorkerOptions } from "../../workerOptions";
import { useMaterialOptions } from "../../Materials/materialFormat";
import { cityName } from "../../workerFormat";

export default function useStatLabels() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const { options: workerOptions } = useWorkerOptions();
    const { options: materialOptions } = useMaterialOptions();

    const trade = useCallback(
        (id) => {
            if (!id) return "—";
            if (id === "other") return t("workersApp.trade.otherTrades", "Other trades");
            return labelOf(tradeOf(workerOptions, id), lang) || id;
        },
        [workerOptions, lang, t]
    );
    const category = useCallback(
        (id) => {
            if (!id) return "—";
            if (id === "other") return t("workersApp.materials.categories.other", "Other");
            const item = materialOptions?.categories?.find((entry) => entry.id === id);
            return item?.labels?.[lang] || item?.labels?.en || id;
        },
        [materialOptions, lang, t]
    );
    const city = useCallback((name) => (name ? cityName(name, lang) : "—"), [lang]);
    // Fixed values: item types, channels, job statuses, request kinds...
    const value = useCallback((key) => t(`workerStats.values.${key}`, key), [t]);

    return { trade, category, city, value, lang };
}
