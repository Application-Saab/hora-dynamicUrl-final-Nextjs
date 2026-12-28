// Guest page from the photographer QR (/scan?p=<id>): confirm event, verify number by OTP, link comes on WhatsApp.
import { useEffect, useState } from "react";
import Head from "next/head";
import { GUEST_QR_API } from "@/utils/apiconstants";
import "../../css/scan.css";

const Message = ({ icon, title, text, btnText, onBtn }) => (
  <div>
    <div className="gq-center">
      <div className="gq-big">{icon}</div>
      <h1>{title}</h1>
      <p className="gq-sub">{text}</p>
    </div>
    {btnText && (
      <button className="gq-btn sec" onClick={onBtn}>{btnText}</button>
    )}
  </div>
);

// Random id for this phone's browser, so refreshing the page is not counted as a new guest.
const getDeviceId = () => {
  try {
    let id = localStorage.getItem("gq_device");
    if (!id) {
      id = (window.crypto && window.crypto.randomUUID)
        ? window.crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem("gq_device", id);
    }
    return id;
  } catch (e) {
    return "";
  }
};

const postJson = (url, body) =>
  fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).then((r) => r.json());

const ScanPage = () => {
  const [id, setId] = useState("");
  const [now, setNow] = useState("");
  const [view, setView] = useState("loading"); // loading|choose|confirm|number|otp|done|noevent|notstarted|ended|closed|declined|error
  const [event, setEvent] = useState(null); // the event the guest is registering for
  const [events, setEvents] = useState([]); // all events the photographer is covering right now
  const [picked, setPicked] = useState(""); // id selected on the event list
  const [registered, setRegistered] = useState(null); // set when this number had already registered
  const [info, setInfo] = useState(null); // event name/slot for the not-started / ended screens
  const [phoneCfg, setPhoneCfg] = useState(null);
  const [otpCfg, setOtpCfg] = useState(null);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendLeft, setResendLeft] = useState(0);

  const q = now ? `?now=${encodeURIComponent(now)}` : "";

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const pid = (sp.get("p") || "").replace(/[^a-f0-9]/gi, "");
    const n = sp.get("now") || "";
    setId(pid);
    setNow(n);
    if (!pid || !GUEST_QR_API) { setView("noevent"); return; }
    const params = new URLSearchParams();
    if (n) params.set("now", n);
    const device = getDeviceId();
    if (device) params.set("d", device);
    const qs = params.toString();
    fetch(`${GUEST_QR_API}/api/guest-qr/event/${pid}${qs ? `?${qs}` : ""}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) {
          setInfo(d.event || null);
          setView(d.code === "event_not_started" ? "notstarted" : d.code === "event_ended" ? "ended" : "noevent");
          return;
        }
        const list = d.events || [d.event];
        setEvents(list);
        setEvent(list[0]);
        setPhoneCfg(d.phone);
        setOtpCfg(d.otp);
        setView(list.length > 1 ? "choose" : "confirm");
      })
      .catch(() => setView("error"));
  }, []);

  // Resend countdown
  useEffect(() => {
    if (resendLeft <= 0) return undefined;
    const t = setTimeout(() => setResendLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendLeft]);

  const reload = () => window.location.reload();

  const numberErr = (length) => `Please enter a valid ${length}-digit mobile number.`;

  // Step 1: send the OTP to the typed number
  const sendOtp = () => {
    const { regex, length } = phoneCfg;
    if (!new RegExp(regex).test(phone)) { setErr(numberErr(length)); return; }
    setBusy(true);
    setErr("");
    postJson(`${GUEST_QR_API}/api/guest-qr/send-otp${q}`, { photographerId: id, orderId: event.id, phone })
      .then((x) => {
        setBusy(false);
        if (!x.error && x.already) { setRegistered(x.registered || null); setView("done"); return; }
        if (!x.error) { setOtp(""); setResendLeft(x.resendIn || otpCfg.resendSec); setView("otp"); return; }
        if (x.code === "otp_cooldown") { setOtp(""); setResendLeft(x.retryAfter || otpCfg.resendSec); setView("otp"); return; }
        setErr(
          x.code === "invalid_phone" ? numberErr(length)
          : x.code === "otp_limit" ? "Too many OTP requests for this number. Please try again in a few minutes."
          : x.code === "rate_limited" ? "Too many attempts. Please try again in a few minutes."
          : x.code === "otp_send_failed" ? "We could not send the OTP right now. Please try again shortly."
          : x.code === "no_live_event" ? "This event is not active right now."
          : x.code === "guest_qr_disabled" ? "Photo requests are closed for this event."
          : "We could not send the OTP. Please try again shortly."
        );
      })
      .catch(() => { setBusy(false); setErr("Please check your internet connection and try again."); });
  };

  // Step 2: check the OTP, then the backend pre-registers the number on the event
  const verifyOtp = (code) => {
    const value = (code !== undefined ? code : otp).replace(/\D/g, "");
    if (value.length !== otpCfg.length) { setErr(`Please enter the ${otpCfg.length}-digit OTP.`); return; }
    if (busy) return;
    setBusy(true);
    setErr("");
    postJson(`${GUEST_QR_API}/api/guest-qr/verify-otp${q}`, { photographerId: id, orderId: event.id, phone, otp: value })
      .then((x) => {
        if (!x.error) { setBusy(false); setRegistered(x.registered || null); setView("done"); return; }
        setBusy(false);
        setErr(
          x.code === "otp_invalid" ? `Incorrect OTP.${typeof x.attemptsLeft === "number" ? ` ${x.attemptsLeft} attempt(s) left.` : ""}`
          : x.code === "otp_expired" ? "This OTP has expired. Please request a new one."
          : x.code === "otp_attempts" ? "Too many wrong attempts. Please request a new OTP."
          : x.code === "event_full" ? "This event is no longer accepting new requests."
          : x.code === "no_live_event" ? "This event is not active right now."
          : "We could not verify the OTP. Please try again shortly."
        );
      })
      .catch(() => { setBusy(false); setErr("Please check your internet connection and try again."); });
  };

  const confirmChoice = () => {
    const chosen = events.find((e) => e.id === picked);
    if (chosen) { setEvent(chosen); setErr(""); setView("number"); }
  };

  const changeNumber = () => { setOtp(""); setErr(""); setResendLeft(0); setView("number"); };

  let body;
  if (view === "loading") {
    body = (<><div className="gq-spin" /><p className="gq-sub gq-center">Finding your event...</p></>);
  } else if (view === "noevent") {
    body = <Message icon={"\uD83D\uDCF7"} title="No event in progress" text="If your event is about to begin, please scan this QR code again in a little while." btnText="Check again" onBtn={reload} />;
  } else if (view === "notstarted") {
    body = <Message icon={"\u23F3"} title="Your event has not started yet" text={`${info && info.eventName ? `${info.eventName} starts at ${String(info.slot || "").split("-")[0].trim()}. ` : ""}Please scan this QR code again once the event starts.`} btnText="Check again" onBtn={reload} />;
  } else if (view === "ended") {
    body = <Message icon={"\uD83C\uDF89"} title="Your event has finished" text="This event has come to an end. Thank you for being a part of these beautiful memories!" />;
  } else if (view === "closed") {
    body = <Message icon={"\uD83D\uDD12"} title="Photo requests are closed" text="The host has turned off guest photo requests for this event." />;
  } else if (view === "error") {
    body = <Message icon={"\u26A0\uFE0F"} title="Something went wrong" text="Please check your internet connection and try again." btnText="Try again" onBtn={reload} />;
  } else if (view === "declined") {
    body = <Message icon={"\uD83D\uDE4F"} title="No problem" text="This QR code belongs to a different event. Please scan the QR code worn by your event photographer." />;
  } else if (view === "done" && registered) {
    body = <Message icon={"\u2705"} title="You're already registered" text={`This number is registered for ${registered.eventName} (${registered.slot}). We will send the photo link on WhatsApp.`} />;
  } else if (view === "done") {
    body = <Message icon={"\u2705"} title="You're all set!" text={`Your number is verified and saved. We will message ${phoneCfg.dialCode} ${phone.slice(0, 2)}XXXXXX${phone.slice(-2)} on WhatsApp as soon as your photos are ready.`} />;
  } else if (view === "choose") {
    body = (
      <>
        <h1>Which is your event?</h1>
        <p className="gq-sub">Our photographer is covering more than one event right now. Please select yours.</p>
        <div role="radiogroup" aria-label="Events">
          {events.map((e) => (
            <button type="button" role="radio" aria-checked={picked === e.id} key={e.id} className={`gq-event gq-pick${picked === e.id ? " on" : ""}`} onClick={() => setPicked(e.id)}>
              <span className="gq-dot" />
              <span className="gq-pick-body">
                <span className="gq-name">{e.eventName}</span>
                {e.venue && <span className="gq-row"><i>{"\uD83D\uDCCD"}</i><span>{e.venue}</span></span>}
                <span className="gq-row"><i>{"\uD83D\uDD52"}</i><span>{e.slot}</span></span>
              </span>
            </button>
          ))}
        </div>
        <button className="gq-btn pri" disabled={!picked} onClick={confirmChoice}>Yes, this is my event</button>
        <button className="gq-btn sec" onClick={() => setView("declined")}>None of these is my event</button>
      </>
    );
  } else if (view === "confirm") {
    body = (
      <>
        <h1>Is this your event?</h1>
        <p className="gq-sub">Our photographer is currently covering this event. Please confirm to continue.</p>
        <div className="gq-event">
          <div className="gq-name">{event.eventName}</div>
          {event.venue && <div className="gq-row"><i>{"\uD83D\uDCCD"}</i><span>{event.venue}</span></div>}
          <div className="gq-row"><i>{"\uD83D\uDD52"}</i><span>{event.slot}</span></div>
        </div>
        <button className="gq-btn pri" onClick={() => setView("number")}>Yes, this is my event</button>
        <button className="gq-btn sec" onClick={() => setView("declined")}>No, this is not my event</button>
      </>
    );
  } else if (view === "otp") {
    body = (
      <>
        <h1>Enter the OTP</h1>
        <p className="gq-sub">
          We sent a {otpCfg.length}-digit code by SMS to {phoneCfg.dialCode} {phone.slice(0, 2)}XXXXXX{phone.slice(-2)}. It is valid for {otpCfg.ttlMin} minutes.
        </p>
        <form onSubmit={(e) => { e.preventDefault(); verifyOtp(); }}>
          <label className="gq-label" htmlFor="gq-otp-input">One-time password</label>
          {/* autocomplete="one-time-code" lets the phone offer the code from the SMS above the keyboard */}
          <input
            id="gq-otp-input"
            name="otp"
            className="gq-otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={otpCfg.length}
            placeholder={"\u2022".repeat(otpCfg.length)}
            value={otp}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(0, otpCfg.length);
              setOtp(v);
              setErr("");
              if (v.length === otpCfg.length) verifyOtp(v);
            }}
          />
          <div className="gq-err">{err}</div>
          <button type="submit" className="gq-btn pri" disabled={busy}>{busy ? "Verifying..." : "Verify & continue"}</button>
        </form>
        <div className="gq-links">
          <button type="button" className="gq-link" disabled={resendLeft > 0 || busy} onClick={sendOtp}>
            {resendLeft > 0 ? `Resend OTP in ${resendLeft}s` : "Resend OTP"}
          </button>
          <button type="button" className="gq-link" onClick={changeNumber}>Change number</button>
        </div>
      </>
    );
  } else {
    const { dialCode, length } = phoneCfg;
    body = (
      <>
        <h1>Where should we send your photos?</h1>
        <p className="gq-sub">
          {event.photosReady
            ? "Your photos are ready. Enter your mobile number, verify it with an OTP and we will send you the link on WhatsApp within a few minutes."
            : "Enter your mobile number and verify it with an OTP (sent by SMS). We will send you a link on WhatsApp as soon as your photos are ready."}
        </p>
        {/* A <form> + name/id + autocomplete="tel-national" lets the phone's browser (Chrome on Android,
            Safari on iOS) show the user's saved mobile numbers above the keyboard, like Gmail accounts. */}
        <form onSubmit={(e) => { e.preventDefault(); sendOtp(); }}>
          <label className="gq-label" htmlFor="gq-phone-input">WhatsApp number</label>
          <div className="gq-phone">
            <span>{dialCode}</span>
            <input
              id="gq-phone-input"
              name="phone"
              type="tel"
              autoComplete="tel-national"
              autoFocus
              placeholder={`${length}-digit mobile number`}
              value={phone}
              onChange={(e) => {
                // Autofill may fill "+91 98765 43210": keep only the last `length` digits (drops +91 / 0)
                const digits = e.target.value.replace(/\D/g, "");
                setPhone(digits.length > length ? digits.slice(-length) : digits);
                setErr("");
              }}
            />
          </div>
          <div className="gq-err">{err}</div>
          <button type="submit" className="gq-btn pri" disabled={busy}>{busy ? "Sending OTP..." : "Send OTP"}</button>
        </form>
        <p className="gq-note">Your number will only be used to send you your event photos.</p>
        {events.length > 1 && (
          <div className="gq-center">
            <button type="button" className="gq-link" onClick={() => { setErr(""); setView("choose"); }}>Change event ({event.eventName}, {event.slot})</button>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <Head>
        <title>HORA | Your event photos</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <div className="gq-page">
        <div className="gq-wrap">
          <div className="gq-brand">HORA</div>
          <div className="gq-tag">Your event photos, delivered on WhatsApp</div>
          <div className="gq-card">{body}</div>
        </div>
      </div>
    </>
  );
};

export default ScanPage;
