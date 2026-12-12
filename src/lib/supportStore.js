// Sends all three HelpPanel forms to the "helpMessages" collection.
import { serverTimestamp } from "firebase/firestore";
import { submitHelpMessage } from "@/lib/Helpqueries";

export { serverTimestamp };

// HelpPanel's collection names are ignored; everything goes to helpMessages.
export const collection = (_db, name) => name;

export async function addDoc(_name, data) {
    const { type, role, email, rating, preferredDate, preferredTime } = data;
    let { subject, message } = data;
    const extra = {};

    if (type === "feedback") {
        subject = `Feedback (${rating}/5)`;
        extra.rating = rating;
    }

    if (type === "google_meet") {
        subject = data.topic;
        message = `Google Meet request from ${data.name} on ${preferredDate} at ${preferredTime}. Topic: ${data.topic}`;
        Object.assign(extra, { preferredDate, preferredTime });
    }

    await submitHelpMessage({ type, role, email, subject, message, extra });
}