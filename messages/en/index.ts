import app from "./app.json";
import chat from "./chat.json";
import common from "./common.json";
import cv from "./cv.json";
import jobs from "./jobs.json";
import jobsForYou from "./jobsForYou.json";
import marketing from "./marketing.json";
import pages from "./pages.json";

/**
 * The English messages, one file per area of the app under its own namespace. They are the source every
 * other locale translates, and their shape is the type of every locale's messages (global.d.ts).
 */
const en = { common, marketing, pages, jobs, jobsForYou, cv, chat, app };

export default en;
