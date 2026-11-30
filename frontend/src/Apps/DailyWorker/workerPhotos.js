// src/Apps/DailyWorker/workerPhotos.js
// Photos of the Daily worker banner and of the trades ("Explore categories").
//
// 1. A local copy in src/assets/workers/categories/<name>.jpg is used first
//    (loaded with import.meta.glob, so a missing file never breaks the build).
//    Run `npm run worker-photos` once to download them there, or drop your own
//    photo with the trade id as name (mason.jpg, tiler.jpg, cleaning.jpg...).
// 2. Otherwise the free Pexels photo below is shown (Pexels License: free to
//    use, no permission or credit required).
// 3. If neither loads, the tile shows its icon.

const files = import.meta.glob("../../assets/workers/categories/*.{jpg,jpeg,png,webp}", { eager: true, import: "default" });

export const WORKER_PHOTOS = Object.fromEntries(
    Object.entries(files).map(([path, url]) => [
        path
            .split("/")
            .pop()
            .replace(/\.[^.]+$/, ""),
        url,
    ]),
);

// name (trade id, "all" or "banner") -> Pexels photo id and what it shows.
export const WORKER_PHOTO_SOURCES = {
    banner: { id: "7218029", about: "Two people painting a wall with rollers" },
    all: { id: "7285920", about: "Carpenter using a power drill on wood" },
    plumber: { id: "6419128", about: "Plumber's hands installing steel pipes" },
    electrician: { id: "257736", about: "Electrician working on a circuit breaker panel" },
    painter: { id: "5583116", about: "Painting a wall with a roller" },
    carpenter: { id: "5974387", about: "Carpenter drilling a wooden plank" },
    welder: { id: "11673107", about: "Welder at work with sparks" },
    mechanic: { id: "5835355", about: "Man checking a car engine under the hood" },
    solar: { id: "8853536", about: "Technician checking solar panels" },
    gardener: { id: "4162016", about: "Gardener mowing a lawn" },
};

const pexelsUrl = (id, width, height) =>
    `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${width}&h=${height}`;

/** Photo of a trade / the banner: local copy, else the Pexels photo (cropped), else "". */
export function workerPhoto(name, { width = 320, height = 220 } = {}) {
    if (WORKER_PHOTOS[name]) return WORKER_PHOTOS[name];
    const source = WORKER_PHOTO_SOURCES[name];
    return source ? pexelsUrl(source.id, width, height) : "";
}
