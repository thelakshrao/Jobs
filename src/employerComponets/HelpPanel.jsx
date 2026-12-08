"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { auth, db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import mainlogo from "@/images/mainlogo.png";
import helpSupportImg from "@/images/help-support.png";
import {
  IoCloseOutline,
  IoMailOutline,
  IoCallOutline,
  IoLocationOutline,
  IoTimeOutline,
  IoSendOutline,
  IoStar,
  IoStarOutline,
  IoVideocamOutline,
  IoChatbubbleEllipsesOutline,
  IoCheckmarkCircle,
  IoCalendarOutline,
} from "react-icons/io5";

const FONT_STACK = "Arial, Helvetica, sans-serif";

const CONTACT_DETAILS = {
  phone: "+1 437-967-3178",
  phoneHref: "tel:+14379673178",
  infoEmail: "info@thejobsabroad.com",
  supportEmail: "support@thejobsabroad.com",
  address: "30 Eglinton Ave W, Mississauga, ON L5R 3E7, Canada",
  mapsHref:
    "https://www.google.com/maps/search/?api=1&query=30+Eglinton+Ave+W,+Mississauga,+ON+L5R+3E7,+Canada",
  hours: "Monday – Saturday",
};

const RATING_LABELS = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

export default function HelpPanel({ open, onClose, role = "applicant" }) {
  const [activeTab, setActiveTab] = useState("query"); // "query" | "feedback" | "meet"
  const [user, setUser] = useState(null);

  // Query state
  const [querySubject, setQuerySubject] = useState("");
  const [queryEmail, setQueryEmail] = useState("");
  const [queryMessage, setQueryMessage] = useState("");

  // Feedback state
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [feedbackMessage, setFeedbackMessage] = useState("");

  // Google Meet request state
  const [meetName, setMeetName] = useState("");
  const [meetEmail, setMeetEmail] = useState("");
  const [meetDate, setMeetDate] = useState("");
  const [meetTime, setMeetTime] = useState("11:00 AM EST");
  const [meetTopic, setMeetTopic] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submittedType, setSubmittedType] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((u) => {
      setUser(u);
      if (u?.email) {
        setQueryEmail((prev) => prev || u.email);
        setMeetEmail((prev) => prev || u.email);
      }
      if (u?.displayName) {
        setMeetName((prev) => prev || u.displayName);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  const resetFormState = () => {
    setSubmittedType(null);
    setErrorMsg("");
  };

  const handleSubmitQuery = async (e) => {
    e.preventDefault();
    if (!queryMessage.trim()) {
      setErrorMsg("Please enter your query message.");
      return;
    }
    setSubmitting(true);
    setErrorMsg("");
    try {
      await addDoc(collection(db, "supportQueries"), {
        type: "query",
        role,
        uid: user?.uid || null,
        email: queryEmail.trim() || user?.email || "",
        subject: querySubject.trim() || "General Support Query",
        message: queryMessage.trim(),
        status: "open",
        createdAt: serverTimestamp(),
      });
      setQuerySubject("");
      setQueryMessage("");
      setSubmittedType("query");
    } catch (err) {
      console.error("Query submit error:", err);
      setErrorMsg("Could not send query. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    if (!rating || !feedbackMessage.trim()) {
      setErrorMsg("Please select a star rating and write a short message.");
      return;
    }
    setSubmitting(true);
    setErrorMsg("");
    try {
      await addDoc(collection(db, "supportFeedback"), {
        type: "feedback",
        role,
        uid: user?.uid || null,
        email: user?.email || queryEmail.trim() || "",
        rating,
        message: feedbackMessage.trim(),
        createdAt: serverTimestamp(),
      });
      setFeedbackMessage("");
      setRating(5);
      setSubmittedType("feedback");
    } catch (err) {
      console.error("Feedback submit error:", err);
      setErrorMsg("Could not submit feedback. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitMeet = async (e) => {
    e.preventDefault();
    if (!meetEmail.trim() || !meetDate) {
      setErrorMsg("Please provide your email and preferred date.");
      return;
    }
    setSubmitting(true);
    setErrorMsg("");
    try {
      await addDoc(collection(db, "googleMeetRequests"), {
        type: "google_meet",
        role,
        uid: user?.uid || null,
        name: meetName.trim() || "User",
        email: meetEmail.trim(),
        preferredDate: meetDate,
        preferredTime: meetTime,
        topic: meetTopic.trim() || "1-on-1 Support Call",
        status: "pending",
        createdAt: serverTimestamp(),
      });
      setMeetTopic("");
      setSubmittedType("meet");
    } catch (err) {
      console.error("Google Meet request error:", err);
      setErrorMsg("Could not request Google Meet. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const activeStar = hoverRating || rating;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
      style={{ fontFamily: FONT_STACK }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-5xl rounded-3xl bg-white border border-[#EFEFEA] overflow-hidden my-auto"
        style={{ boxShadow: "0 24px 70px rgba(0,0,0,0.24)" }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Help Center"
          className="absolute right-5 top-5 z-20 w-9 h-9 rounded-full bg-[#FCFCFA] border border-[#EFEFEA] hover:border-black flex items-center justify-center text-black cursor-pointer transition-colors"
        >
          <IoCloseOutline size={20} />
        </button>

        <div className="px-6 sm:px-10 pt-7 pb-6 bg-[#FCFCFA] border-b border-[#EFEFEA] text-center flex flex-col items-center">
          <Image
            src={mainlogo}
            alt="JobsAbroad"
            height={36}
            className="h-9 w-auto object-contain mb-3"
            priority
          />

          <h2 className="text-3xl sm:text-4xl font-bold text-black tracking-tight leading-tight">
            How we can help?
          </h2>

          <p className="text-[13px] sm:text-[14px] text-[#4A4A48] max-w-xl mt-2 leading-relaxed">
            Reach our support team directly, send a query, share your feedback
            or book one-on-one Google Meet session.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 bg-white">
          <div className="lg:col-span-5 p-5 sm:p-6 bg-[#FCFCFA]/60 border-b lg:border-b-0 lg:border-r border-[#EFEFEA] flex items-center justify-center">
            <div className="relative w-full aspect-[4/4.3] rounded-2xl overflow-hidden border border-[#EFEFEA] bg-white">
              <Image
                src={helpSupportImg}
                alt="JobsAbroad Support Team"
                fill
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 p-5 sm:p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2 pb-4 border-b border-[#EFEFEA] overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => {
                    resetFormState();
                    setActiveTab("query");
                  }}
                  className={`px-3 sm:px-3.5 py-2 rounded-full text-[11px] font-bold uppercase tracking-wider border flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${activeTab === "query"
                    ? "bg-black text-white border-black"
                    : "bg-[#FCFCFA] text-black border-[#EFEFEA] hover:border-black"
                    }`}
                >
                  <IoChatbubbleEllipsesOutline size={13} />
                  Send a Query
                </button>

                <button
                  type="button"
                  onClick={() => {
                    resetFormState();
                    setActiveTab("feedback");
                  }}
                  className={`px-3 sm:px-3.5 py-2 rounded-full text-[11px] font-bold uppercase tracking-wider border flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${activeTab === "feedback"
                    ? "bg-black text-white border-black"
                    : "bg-[#FCFCFA] text-black border-[#EFEFEA] hover:border-black"
                    }`}
                >
                  <IoStar size={13} />
                  Share Feedback
                </button>

                <button
                  type="button"
                  onClick={() => {
                    resetFormState();
                    setActiveTab("meet");
                  }}
                  className={`px-3 sm:px-3.5 py-2 rounded-full text-[11px] font-bold uppercase tracking-wider border flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${activeTab === "meet"
                    ? "bg-[#3B82F6] text-white border-[#3B82F6]"
                    : "bg-[#FCFCFA] text-[#3B82F6] border-[#3B82F6]/40 hover:border-[#3B82F6]"
                    }`}
                >
                  <IoVideocamOutline size={14} />
                  Request a Google Meet
                </button>
              </div>

              {errorMsg && (
                <div className="mt-4 px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-600 text-[12px] font-bold">
                  {errorMsg}
                </div>
              )}

              {submittedType ? (
                <div className="my-7 rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] p-7 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-green-600 text-white flex items-center justify-center mx-auto mb-3">
                    <IoCheckmarkCircle size={26} />
                  </div>
                  <h3 className="text-[17px] font-bold text-black">
                    {submittedType === "query"
                      ? "Query Sent Successfully!"
                      : submittedType === "feedback"
                        ? "Thank You for Your Feedback!"
                        : "Google Meet Request Received!"}
                  </h3>
                  <p className="text-[12.5px] text-[#4A4A48] max-w-md mx-auto mt-1.5 leading-relaxed">
                    {submittedType === "query"
                      ? "Our team at support@thejobsabroad.com has received your query and will respond shortly."
                      : submittedType === "feedback"
                        ? "Your 5-star rating and message have been recorded to help us improve."
                        : "We will email your Google Meet link shortly during our Monday – Saturday support hours."}
                  </p>
                  <button
                    type="button"
                    onClick={resetFormState}
                    className="mt-4 px-5 py-2 rounded-full bg-black text-white border border-black hover:bg-white hover:text-black text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Send Another
                  </button>
                </div>
              ) : activeTab === "query" ? (
                /* TAB 1: SEND A QUERY */
                <form onSubmit={handleSubmitQuery} className="mt-4 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10.5px] font-bold uppercase tracking-wider text-black mb-1">
                        Your Email
                      </label>
                      <input
                        type="email"
                        required
                        value={queryEmail}
                        onChange={(e) => setQueryEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full h-10 px-3.5 rounded-xl bg-[#FCFCFA] border border-[#EFEFEA] focus:border-black outline-none text-[13px] text-black"
                      />
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-bold uppercase tracking-wider text-black mb-1">
                        Subject
                      </label>
                      <input
                        type="text"
                        value={querySubject}
                        onChange={(e) => setQuerySubject(e.target.value)}
                        placeholder="Application, profile, or general help"
                        className="w-full h-10 px-3.5 rounded-xl bg-[#FCFCFA] border border-[#EFEFEA] focus:border-black outline-none text-[13px] text-black"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-wider text-black mb-1">
                      Your Query
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={queryMessage}
                      onChange={(e) => setQueryMessage(e.target.value)}
                      placeholder="Write your question or issue here..."
                      className="w-full p-3.5 rounded-xl bg-[#FCFCFA] border border-[#EFEFEA] focus:border-black outline-none text-[13px] text-black resize-none"
                    />
                  </div>

                  <div className="pt-1 flex justify-end">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-6 py-2.5 rounded-full bg-black text-white border border-black hover:bg-[#3B82F6] hover:border-[#3B82F6] text-[11px] font-bold uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <IoSendOutline size={13} />
                      {submitting ? "Sending..." : "Send Query"}
                    </button>
                  </div>
                </form>
              ) : activeTab === "feedback" ? (
                /* TAB 2: SHARE FEEDBACK (MAX 5 STARS + MESSAGE) */
                <form
                  onSubmit={handleSubmitFeedback}
                  className="mt-4 space-y-3.5"
                >
                  <div className="rounded-2xl bg-[#FCFCFA] border border-[#EFEFEA] p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-black">
                        Rate Us (Max 5 Stars)
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#EFEFEA] text-[11px] font-bold text-[#3B82F6]">
                        {activeStar} / 5 · {RATING_LABELS[activeStar]}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const filled = star <= activeStar;
                        return (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setRating(star)}
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(0)}
                            aria-label={`Rate ${star} stars`}
                            className="p-1.5 rounded-xl bg-white border border-[#EFEFEA] hover:border-black transition-transform hover:scale-105 cursor-pointer"
                          >
                            {filled ? (
                              <IoStar size={22} className="text-amber-400" />
                            ) : (
                              <IoStarOutline
                                size={22}
                                className="text-[#8A8A86]"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-wider text-black mb-1">
                      Your Feedback Message
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={feedbackMessage}
                      onChange={(e) => setFeedbackMessage(e.target.value)}
                      placeholder="Share your feedback with a short message..."
                      className="w-full p-3.5 rounded-xl bg-[#FCFCFA] border border-[#EFEFEA] focus:border-black outline-none text-[13px] text-black resize-none"
                    />
                  </div>

                  <div className="pt-1 flex justify-end">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-6 py-2.5 rounded-full bg-black text-white border border-black hover:bg-[#3B82F6] hover:border-[#3B82F6] text-[11px] font-bold uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <IoStar size={13} />
                      {submitting ? "Submitting..." : "Submit Feedback"}
                    </button>
                  </div>
                </form>
              ) : (
                /* TAB 3: REQUEST A GOOGLE MEET */
                <form onSubmit={handleSubmitMeet} className="mt-4 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10.5px] font-bold uppercase tracking-wider text-black mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={meetName}
                        onChange={(e) => setMeetName(e.target.value)}
                        placeholder="Your name"
                        className="w-full h-10 px-3.5 rounded-xl bg-[#FCFCFA] border border-[#EFEFEA] focus:border-black outline-none text-[13px] text-black"
                      />
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-bold uppercase tracking-wider text-black mb-1">
                        Email for Google Meet Link
                      </label>
                      <input
                        type="email"
                        required
                        value={meetEmail}
                        onChange={(e) => setMeetEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full h-10 px-3.5 rounded-xl bg-[#FCFCFA] border border-[#EFEFEA] focus:border-black outline-none text-[13px] text-black"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10.5px] font-bold uppercase tracking-wider text-black mb-1">
                        Preferred Date (Mon – Sat)
                      </label>
                      <input
                        type="date"
                        required
                        min={new Date().toISOString().split("T")[0]}
                        value={meetDate}
                        onChange={(e) => setMeetDate(e.target.value)}
                        className="w-full h-10 px-3.5 rounded-xl bg-[#FCFCFA] border border-[#EFEFEA] focus:border-black outline-none text-[13px] text-black"
                      />
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-bold uppercase tracking-wider text-black mb-1">
                        Preferred Time
                      </label>
                      <select
                        value={meetTime}
                        onChange={(e) => setMeetTime(e.target.value)}
                        className="w-full h-10 px-3.5 rounded-xl bg-[#FCFCFA] border border-[#EFEFEA] focus:border-black outline-none text-[13px] text-black"
                      >
                        <option value="10:00 AM EST">10:00 AM EST</option>
                        <option value="11:00 AM EST">11:00 AM EST</option>
                        <option value="02:00 PM EST">02:00 PM EST</option>
                        <option value="04:30 PM EST">04:30 PM EST</option>
                        <option value="06:00 PM EST">06:00 PM EST</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-wider text-black mb-1">
                      Discussion Topic
                    </label>
                    <input
                      type="text"
                      value={meetTopic}
                      onChange={(e) => setMeetTopic(e.target.value)}
                      placeholder="Profile help, job applications, or employer verification"
                      className="w-full h-10 px-3.5 rounded-xl bg-[#FCFCFA] border border-[#EFEFEA] focus:border-black outline-none text-[13px] text-black"
                    />
                  </div>

                  <div className="pt-1 flex items-center justify-between gap-3">
                    <span className="text-[11px] font-bold text-[#4A4A48] flex items-center gap-1">
                      <IoCalendarOutline size={14} className="text-[#3B82F6]" />
                      15-min 1-on-1 Google Meet
                    </span>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-6 py-2.5 rounded-full bg-[#3B82F6] text-white border border-[#3B82F6] hover:bg-black hover:border-black text-[11px] font-bold uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <IoVideocamOutline size={14} />
                      {submitting
                        ? "Requesting..."
                        : "Request a Google Meet"}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="mt-5 pt-3.5 border-t border-[#EFEFEA] flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#4A4A48]">
              <span>
                Need urgent assistance? Email us on{" "}
                <a
                  href={`mailto:${CONTACT_DETAILS.supportEmail}`}
                  className="font-bold text-black hover:text-[#3B82F6] underline"
                >
                  {CONTACT_DETAILS.supportEmail}
                </a>
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-black">
                <IoTimeOutline size={13} className="text-[#3B82F6]" />
                {CONTACT_DETAILS.hours}
              </span>
            </div>
          </div>
        </div>

        <div className="px-6 sm:px-8 py-4 bg-[#FCFCFA] border-t border-[#EFEFEA]">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#4A4A48] text-center mb-2.5">
            Contact us at
          </p>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-[12px]">
            <a
              href={CONTACT_DETAILS.phoneHref}
              className="inline-flex items-center gap-2 font-bold text-black hover:text-[#3B82F6] transition-colors"
            >
              <span className="w-7 h-7 rounded-full bg-[#3B82F6] text-white flex items-center justify-center shrink-0">
                <IoCallOutline size={14} />
              </span>
              <span>{CONTACT_DETAILS.phone}</span>
            </a>

            <a
              href={`mailto:${CONTACT_DETAILS.supportEmail}`}
              className="inline-flex items-center gap-2 font-bold text-black hover:text-[#3B82F6] transition-colors"
            >
              <span className="w-7 h-7 rounded-full bg-[#3B82F6] text-white flex items-center justify-center shrink-0">
                <IoMailOutline size={14} />
              </span>
              <span>{CONTACT_DETAILS.supportEmail}</span>
            </a>

            <a
              href={`mailto:${CONTACT_DETAILS.infoEmail}`}
              className="inline-flex items-center gap-2 font-bold text-black hover:text-[#3B82F6] transition-colors"
            >
              <span className="w-7 h-7 rounded-full bg-[#3B82F6] text-white flex items-center justify-center shrink-0">
                <IoMailOutline size={14} />
              </span>
              <span>{CONTACT_DETAILS.infoEmail}</span>
            </a>

            <a
              href={CONTACT_DETAILS.mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 font-bold text-black hover:text-[#3B82F6] transition-colors"
            >
              <span className="w-7 h-7 rounded-full bg-[#3B82F6] text-white flex items-center justify-center shrink-0">
                <IoLocationOutline size={14} />
              </span>
              <span>{CONTACT_DETAILS.address}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}