// backend/apps/workers/controllers/admin/materialAdminController.js
//
// Admin › Daily worker › Material market: every listing, its status and its
// requests. Delete removes the listing, its requests and its photos.
// Section "workerPublications" (read: see, write: delete).

import mongoose from "mongoose";

import WorkerMaterial from "../../models/WorkerMaterial.js";
import WorkerMaterialRequest from "../../models/WorkerMaterialRequest.js";
import User from "../../../main/models/User.js";
import { MATERIAL_STATUSES } from "../../utils/materialOptions.js";
import { escapeRegex, normalize } from "../../utils/workerValidation.js";
import { removeMaterial, toMaterialView } from "../materialController.js";
import WorkerMaterialWanted from "../../models/WorkerMaterialWanted.js";
import WorkerMaterialOffer from "../../models/WorkerMaterialOffer.js";
import { WANTED_STATUSES } from "../../utils/materialOptions.js";
import { removeWanted, toWantedView } from "../materialWantedController.js";
import { periodStart } from "./workerAdminController.js";

const MAX_ITEMS = 300;

export async function getAdminMaterials(req, res) {
    try {
        const filter = {};
        const start = periodStart(String(req.query.period || "all"));
        if (start) filter.createdAt = { $gte: start };
        const status = String(req.query.status || "");
        if (MATERIAL_STATUSES.includes(status)) filter.status = status;
        const q = normalize(req.query.q || "").trim().slice(0, 80);
        if (q) filter.searchText = { $regex: escapeRegex(q) };

        const [materials, statusRows] = await Promise.all([
            WorkerMaterial.find(filter).sort({ createdAt: -1 }).limit(MAX_ITEMS).lean(),
            WorkerMaterial.aggregate([{ $match: { ...filter, status: { $exists: true } } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
        ]);
        const ids = materials.map((material) => material._id);
        const [sellers, requestRows] = await Promise.all([
            User.find({ _id: { $in: [...new Set(materials.map((material) => String(material.userId)))] } }).select("firstName lastName email profileImage").lean(),
            ids.length ? WorkerMaterialRequest.aggregate([{ $match: { materialId: { $in: ids } } }, { $group: { _id: "$materialId", count: { $sum: 1 } } }]) : [],
        ]);
        const sellerOf = new Map(sellers.map((seller) => [String(seller._id), seller]));
        const requestsOf = new Map(requestRows.map((row) => [String(row._id), row.count]));

        return res.status(200).json({
            success: true,
            counts: Object.fromEntries(statusRows.map((row) => [row._id, row.count])),
            items: materials.map((material) => {
                const seller = sellerOf.get(String(material.userId));
                return {
                    ...toMaterialView(material, {
                        full: true,
                        seller: seller ? { id: String(seller._id), firstName: seller.firstName || "", lastName: seller.lastName || "", profileImage: seller.profileImage || "" } : null,
                    }),
                    sellerEmail: seller?.email || "",
                    requestsCount: requestsOf.get(String(material._id)) || 0,
                };
            }),
        });
    } catch (error) {
        console.error("[Workers] Admin materials error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve material listings." });
    }
}

export async function deleteAdminMaterial(req, res) {
    try {
        if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) return res.status(400).json({ success: false, message: "Invalid listing ID." });
        const material = await WorkerMaterial.findById(req.params.id).lean();
        if (!material) return res.status(404).json({ success: false, message: "Listing not found." });
        await removeMaterial(material);
        console.log(`[Workers] Admin ${req.user?.userId} deleted material ${material._id} of user ${material.userId}`);
        return res.status(200).json({ success: true, id: String(material._id) });
    } catch (error) {
        console.error("[Workers] Admin material delete error:", error);
        return res.status(500).json({ success: false, message: "Failed to delete this listing." });
    }
}

/* Wanted ads ("I am looking for…") */

export async function getAdminWanted(req, res) {
    try {
        const filter = {};
        const start = periodStart(String(req.query.period || "all"));
        if (start) filter.createdAt = { $gte: start };
        const status = String(req.query.status || "");
        if (WANTED_STATUSES.includes(status)) filter.status = status;
        const q = normalize(req.query.q || "").trim().slice(0, 80);
        if (q) filter.searchText = { $regex: escapeRegex(q) };

        const [ads, statusRows] = await Promise.all([
            WorkerMaterialWanted.find(filter).sort({ createdAt: -1 }).limit(MAX_ITEMS).lean(),
            WorkerMaterialWanted.aggregate([{ $match: { ...filter, status: { $exists: true } } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
        ]);
        const ids = ads.map((ad) => ad._id);
        const [posters, offerRows] = await Promise.all([
            User.find({ _id: { $in: [...new Set(ads.map((ad) => String(ad.userId)))] } }).select("firstName lastName email profileImage").lean(),
            ids.length ? WorkerMaterialOffer.aggregate([{ $match: { wantedId: { $in: ids } } }, { $group: { _id: "$wantedId", count: { $sum: 1 } } }]) : [],
        ]);
        const posterOf = new Map(posters.map((user) => [String(user._id), user]));
        const offersOf = new Map(offerRows.map((row) => [String(row._id), row.count]));
        return res.status(200).json({
            success: true,
            counts: Object.fromEntries(statusRows.map((row) => [row._id, row.count])),
            items: ads.map((ad) => {
                const poster = posterOf.get(String(ad.userId));
                return {
                    ...toWantedView(ad, { poster: poster ? { id: String(poster._id), firstName: poster.firstName || "", lastName: poster.lastName || "", profileImage: poster.profileImage || "" } : null }),
                    posterEmail: poster?.email || "",
                    offersCount: offersOf.get(String(ad._id)) || 0,
                };
            }),
        });
    } catch (error) {
        console.error("[Workers] Admin wanted error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve wanted ads." });
    }
}

export async function deleteAdminWanted(req, res) {
    try {
        if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) return res.status(400).json({ success: false, message: "Invalid ad ID." });
        const ad = await WorkerMaterialWanted.findById(req.params.id).lean();
        if (!ad) return res.status(404).json({ success: false, message: "Ad not found." });
        await removeWanted(ad);
        console.log(`[Workers] Admin ${req.user?.userId} deleted wanted ad ${ad._id} of user ${ad.userId}`);
        return res.status(200).json({ success: true, id: String(ad._id) });
    } catch (error) {
        console.error("[Workers] Admin wanted delete error:", error);
        return res.status(500).json({ success: false, message: "Failed to delete this ad." });
    }
}
