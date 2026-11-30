// backend/apps/workers/utils/jobOptions.js
//
// Choices of a job request ("I need a plumber in Agadir on Saturday...").

// open: workers can reply · filled: the client found his worker(s) ·
// completed: the job is done · cancelled: by the client · expired: date passed
export const JOB_STATUSES = ["open", "filled", "completed", "cancelled", "expired"];

// Status changes the client can make himself.
export const JOB_TRANSITIONS = {
    open: ["filled", "completed", "cancelled"],
    filled: ["open", "completed", "cancelled"],
    expired: ["open"],
    cancelled: [],
    completed: [],
};

export const DATE_MODES = ["date", "asap", "flexible"];
export const TIMES_OF_DAY = ["any", "morning", "afternoon", "evening", "night"];
export const DURATIONS = ["hours", "halfDay", "day", "days"];
export const BUDGET_TYPES = ["quote", "day", "job"];
export const JOB_MATERIALS = ["client", "worker", "discuss"];

export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 1500;
export const NEIGHBORHOOD_MAX = 80;
export const ADDRESS_MAX = 160;
export const MAX_WORKERS_NEEDED = 20;
export const MAX_DAYS = 60;
export const MAX_BUDGET = 1000000;
// A job date can be up to 6 months ahead.
export const MAX_DAYS_AHEAD = 183;

// Without a fixed date, a request stays open 30 days.
export const OPEN_DAYS = 30;

// Abuse limits per client.
export const MAX_NEW_PER_DAY = 5;
export const MAX_OPEN_REQUESTS = 10;

// Worker reply
export const RESPONSE_DECISIONS = ["interested", "declined"];
export const RESPONSE_MESSAGE_MAX = 600;
export const RESPONSE_PRICE_TYPES = ["day", "job"];

// How a worker hears about new requests.
export const JOB_ALERT_FREQUENCIES = ["instant", "daily"];
// Notifications sent for one request at most.
export const MAX_RECIPIENTS = 300;
