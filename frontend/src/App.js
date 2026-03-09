import { useState, useEffect, useCallback, useRef } from "react";
import { getSocket, spotsApi, bookingsApi, paymentsApi } from "./services";
import "./App.css";

const C = {
  bg: "#0A0F1E", card: "#111827", border: "#1E2D3D",
  accent: "#00E5A0", accentSoft: "#00E5A015",
  blue: "#4DA6FF", text: "#F0F4FF", muted: "#6B7A99",
  warn: "#FFB800", danger: "#FF4D6D",
};

// ─── Utility ──────────────────────────────────────────────────────────────────
function pctColor(avail, total) {
  const p = (avail / total) * 100;
  return p > 40 ? C.accent : p > 15 ? C.warn : C.danger;
}

// ─── Components ───────────────────────────────────────────────────────────────
function ConnectionBadge({ connected }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 5, background: C.card, border: `1px solid ${C.border}`, borderRadius: 20, padding: "4px 10px" }}>
      <div style={{ width: 7, height: 7, borderRadius: "50%", background: connected ? C.accent : C.danger, boxShadow: connected ? `0 0 6px ${C.accent}` : "none" }} />
      <span style={{ fontSize: 10, fontWeight: 700, color: connected ? C.accent : C.muted }}>
        {connected ? "LIVE" : "OFFLINE"}
      </span>
    </div>
  );
}

function AvailBar({ available, total }) {
  const color = pctColor(available, total);
  return (
    <div style={{ width: "100%", height: 4, background: "#1E2D3D", borderRadius: 4, overflow: "hidden" }}>
      <div className="avail-bar" style={{ width: `${(available / total) * 100}%`, height: "100%", background: color, borderRadius: 4 }} />
    </div>
  );
}

function MapView({ spots, selected, onSelect }) {
  // Map bounding box for Nairobi: lat -1.18 to -1.32, lng 36.76 to 36.90
  const toX = (lng) => ((lng - 36.76) / 0.14) * 100;
  const toY = (lat) => ((-1.18 - lat) / (-0.14)) * 100;

  return (
    <div style={{ position: "relative", width: "100%", height: 260, background: "linear-gradient(135deg,#0D1B2A,#0A2540,#0D1B2A)", borderRadius: 20, overflow: "hidden", border: `1px solid ${C.border}` }}>
      {/* Grid */}
      {[20,40,60,80].map(x => <div key={x} style={{ position:"absolute", left:`${x}%`, top:0, bottom:0, width:1, background:"#1E3A5015" }} />)}
      {[25,50,75].map(y => <div key={y} style={{ position:"absolute", top:`${y}%`, left:0, right:0, height:1, background:"#1E3A5015" }} />)}
      <svg style={{ position:"absolute", inset:0, width:"100%", height:"100%" }}>
        <path d="M 0 130 Q 200 115 400 130 T 700 120" stroke="#1E5A4020" strokeWidth="10" fill="none" />
        <path d="M 250 0 Q 255 130 250 260" stroke="#1E5A4020" strokeWidth="7" fill="none" />
        <path d="M 0 75 Q 300 80 600 65" stroke="#1E5A4015" strokeWidth="5" fill="none" />
        <path d="M 0 190 Q 350 185 700 195" stroke="#1E5A4015" strokeWidth="4" fill="none" />
      </svg>

      {spots.map(s => {
        const x = toX(s.lng);
        const y = toY(s.lat);
        if (x < -5 || x > 105 || y < -5 || y > 105) return null;
        const isSel = selected?.id === s.id;
        const dotColor = s.available === 0 ? C.danger : s.available <= 5 ? C.warn : C.accent;
        return (
          <button key={s.id} onClick={() => onSelect(s)} style={{
            position: "absolute", left: `${x}%`, top: `${y}%`,
            transform: "translate(-50%,-50%)",
            background: isSel ? C.accent : C.card,
            border: `2px solid ${isSel ? C.accent : dotColor}`,
            borderRadius: isSel ? 10 : "50%",
            padding: isSel ? "3px 8px" : "5px",
            cursor: "pointer", transition: "all 0.2s",
            zIndex: isSel ? 10 : 5,
            boxShadow: isSel ? `0 0 14px ${C.accent}60` : `0 0 6px ${dotColor}40`,
          }}>
            {isSel
              ? <span style={{ fontSize: 10, fontWeight: 800, color: C.bg, whiteSpace: "nowrap" }}>KES {s.price}/hr</span>
              : <div style={{ position:"relative", width:9, height:9 }}>
                  <div className="pulse-ring" style={{ position:"absolute", inset:0, borderRadius:"50%", background:dotColor, opacity:0.35 }} />
                  <div style={{ position:"absolute", inset:2, borderRadius:"50%", background:dotColor }} />
                </div>
            }
          </button>
        );
      })}

      {/* You are here */}
      <div style={{ position:"absolute", left:"50%", top:"52%", transform:"translate(-50%,-50%)", width:14, height:14, borderRadius:"50%", background:C.blue, border:"3px solid white", boxShadow:`0 0 18px ${C.blue}80` }} />

      <div style={{ position:"absolute", top:10, left:10, background:"#00000065", backdropFilter:"blur(8px)", borderRadius:8, padding:"3px 9px", fontSize:10, color:C.muted, fontFamily:"monospace" }}>
        📍 Nairobi, KE
      </div>
      <div style={{ position:"absolute", top:10, right:10, background:"#00000065", backdropFilter:"blur(8px)", borderRadius:8, padding:"3px 9px", fontSize:10, color:C.accent }}>
        {spots.filter(s => s.available > 0).length}/{spots.length} available
      </div>
    </div>
  );
}

function SpotCard({ spot, onClick }) {
  const avail = spot.available;
  const color = pctColor(avail, spot.total);
  return (
    <div onClick={() => avail > 0 && onClick(spot)} className="spot-card" style={{
      background: C.card, border: `1px solid ${C.border}`, borderRadius: 16,
      padding: "13px 14px", cursor: avail > 0 ? "pointer" : "not-allowed",
      opacity: avail === 0 ? 0.55 : 1, marginBottom: 9,
    }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:8 }}>
        <div>
          <div style={{ display:"flex", gap:5, marginBottom:2 }}>
            <span style={{ fontSize:9, background:C.accentSoft, color:C.accent, padding:"2px 6px", borderRadius:20, fontWeight:700 }}>{spot.type}</span>
            <span style={{ fontSize:9, color:C.muted }}>{spot.area}</span>
          </div>
          <div style={{ fontSize:14, fontWeight:700, color:C.text }}>{spot.name}</div>
          {spot.amenities?.length > 0 && (
            <div style={{ fontSize:9, color:C.muted, marginTop:2 }}>{spot.amenities.slice(0,3).join(" · ")}</div>
          )}
        </div>
        <div style={{ textAlign:"right" }}>
          <div style={{ fontSize:17, fontWeight:800, color:C.accent }}>KES {spot.price}</div>
          <div style={{ fontSize:9, color:C.muted }}>per hour</div>
        </div>
      </div>
      <AvailBar available={avail} total={spot.total} />
      <div style={{ display:"flex", justifyContent:"space-between", marginTop:6, fontSize:10, color:C.muted }}>
        <span style={{ color, fontWeight:700 }}>{avail === 0 ? "Full" : avail <= 5 ? `${avail} left` : `${avail} free`}</span>
        <span>⭐ {spot.rating}</span>
        <span className="live-badge">● LIVE</span>
      </div>
    </div>
  );
}

function BookingModal({ spot, userId, onClose, onSuccess }) {
  const [hours, setHours] = useState(1);
  const [arrive, setArrive] = useState("Now");
  const [plate, setPlate] = useState("");
  const [phone, setPhone] = useState("");
  const [step, setStep] = useState("form"); // form | paying | done
  const [error, setError] = useState("");
  const slots = ["Now", "30 min", "1 hr", "2 hrs", "Tomorrow 9AM"];

  const handleBook = async () => {
    if (!plate.trim()) return setError("Enter your vehicle plate");
    if (!phone.trim()) return setError("Enter your M-Pesa number");
    setError("");
    setStep("paying");
    try {
      const { booking } = await bookingsApi.create({ spotId: spot.id, userId, hours, arriveAt: arrive, vehiclePlate: plate.toUpperCase() });
      await paymentsApi.mpesaSTKPush({ phone, amount: booking.total, bookingId: booking.id });
      setTimeout(() => onSuccess(booking), 3500);
    } catch (e) {
      setError(e.response?.data?.error || "Booking failed, please try again");
      setStep("form");
    }
  };

  return (
    <div style={{ position:"absolute", inset:0, background:"#000000CC", backdropFilter:"blur(6px)", zIndex:100, display:"flex", alignItems:"flex-end", borderRadius:40 }}>
      <div className="slide-up" style={{ width:"100%", background:C.card, borderRadius:"22px 22px 0 0", border:`1px solid ${C.border}`, padding:"22px 20px 32px" }}>
        {step === "paying" ? (
          <div style={{ textAlign:"center", padding:"20px 0" }}>
            <div className="spin" style={{ width:48, height:48, borderRadius:"50%", border:`3px solid ${C.border}`, borderTop:`3px solid ${C.accent}`, margin:"0 auto 16px" }} />
            <div style={{ fontSize:16, fontWeight:700, color:C.text }}>M-Pesa STK Push Sent</div>
            <div style={{ fontSize:13, color:C.muted, marginTop:6 }}>Check your phone and enter your PIN</div>
            <div style={{ fontSize:12, color:C.accent, marginTop:4 }}>{phone}</div>
          </div>
        ) : (
          <>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:18 }}>
              <div>
                <div style={{ fontSize:17, fontWeight:800, color:C.text }}>{spot.name}</div>
                <div style={{ fontSize:11, color:C.muted }}>{spot.area} · {spot.available} spots free</div>
              </div>
              <button onClick={onClose} style={{ background:"#1E2D3D", border:"none", color:C.muted, width:30, height:30, borderRadius:"50%", cursor:"pointer", fontSize:14 }}>✕</button>
            </div>

            {/* Vehicle plate */}
            <div style={{ marginBottom:13 }}>
              <div style={{ fontSize:10, color:C.muted, marginBottom:6, fontWeight:700, letterSpacing:1, textTransform:"uppercase" }}>Vehicle Plate</div>
              <input value={plate} onChange={e => setPlate(e.target.value)} placeholder="e.g. KBX 123D" style={{ width:"100%", background:"#1E2D3D", border:`1px solid ${C.border}`, borderRadius:10, padding:"10px 12px", fontSize:14, color:C.text, outline:"none", fontFamily:"monospace", letterSpacing:2 }} />
            </div>

            {/* Arrive time */}
            <div style={{ marginBottom:13 }}>
              <div style={{ fontSize:10, color:C.muted, marginBottom:6, fontWeight:700, letterSpacing:1, textTransform:"uppercase" }}>Arrive</div>
              <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                {slots.map(s => (
                  <button key={s} onClick={() => setArrive(s)} style={{ padding:"6px 12px", borderRadius:20, fontSize:11, fontWeight:700, background:arrive===s?C.accent:"#1E2D3D", color:arrive===s?C.bg:C.muted, border:"none", cursor:"pointer", transition:"all 0.15s" }}>{s}</button>
                ))}
              </div>
            </div>

            {/* Duration */}
            <div style={{ marginBottom:13 }}>
              <div style={{ fontSize:10, color:C.muted, marginBottom:6, fontWeight:700, letterSpacing:1, textTransform:"uppercase" }}>Duration</div>
              <div style={{ display:"flex", alignItems:"center", gap:14 }}>
                <button onClick={() => setHours(Math.max(1,hours-1))} style={{ width:36, height:36, borderRadius:"50%", background:"#1E2D3D", border:`1px solid ${C.border}`, color:C.text, fontSize:18, cursor:"pointer" }}>−</button>
                <div style={{ textAlign:"center", minWidth:70 }}>
                  <div style={{ fontSize:30, fontWeight:800, color:C.text }}>{hours}</div>
                  <div style={{ fontSize:10, color:C.muted }}>hr{hours>1?"s":""}</div>
                </div>
                <button onClick={() => setHours(Math.min(8,hours+1))} style={{ width:36, height:36, borderRadius:"50%", background:"#1E2D3D", border:`1px solid ${C.border}`, color:C.text, fontSize:18, cursor:"pointer" }}>+</button>
                <div style={{ marginLeft:"auto", textAlign:"right" }}>
                  <div style={{ fontSize:22, fontWeight:800, color:C.accent }}>KES {spot.price*hours}</div>
                  <div style={{ fontSize:10, color:C.muted }}>total</div>
                </div>
              </div>
            </div>

            {/* M-Pesa phone */}
            <div style={{ marginBottom:14 }}>
              <div style={{ fontSize:10, color:C.muted, marginBottom:6, fontWeight:700, letterSpacing:1, textTransform:"uppercase" }}>M-Pesa Number</div>
              <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="e.g. 0712 345 678" type="tel" style={{ width:"100%", background:"#1E2D3D", border:`1px solid ${C.border}`, borderRadius:10, padding:"10px 12px", fontSize:14, color:C.text, outline:"none" }} />
            </div>

            {error && <div style={{ color:C.danger, fontSize:12, marginBottom:10 }}>⚠ {error}</div>}

            <button onClick={handleBook} style={{ width:"100%", padding:"14px", background:`linear-gradient(135deg,${C.accent},#00C488)`, border:"none", borderRadius:13, fontSize:15, fontWeight:800, color:C.bg, cursor:"pointer", boxShadow:`0 8px 22px ${C.accent}40` }}>
              🅿️ Reserve & Pay with M-Pesa
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function SuccessScreen({ booking, onDone }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", height:"100%", padding:24, textAlign:"center" }}>
      <div className="pop-in" style={{ width:76, height:76, borderRadius:"50%", background:`linear-gradient(135deg,${C.accent},#00C488)`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:34, marginBottom:18, boxShadow:`0 0 36px ${C.accent}60` }}>✓</div>
      <div style={{ fontSize:21, fontWeight:800, color:C.text, marginBottom:5 }}>Spot Reserved!</div>
      <div style={{ fontSize:13, color:C.muted, marginBottom:24 }}>Confirmation sent to your phone</div>
      <div style={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:18, padding:"18px 20px", width:"100%", marginBottom:20 }}>
        {[["Booking ID", booking.id], ["Location", booking.spotName], ["Vehicle", booking.vehiclePlate], ["Duration", `${booking.hours} hr${booking.hours>1?"s":""}`], ["Total Paid", `KES ${booking.total}`], ["Payment", "M-Pesa ✓"]].map(([k,v]) => (
          <div key={k} style={{ display:"flex", justifyContent:"space-between", padding:"7px 0", borderBottom:`1px solid ${C.border}` }}>
            <span style={{ fontSize:12, color:C.muted }}>{k}</span>
            <span style={{ fontSize:12, fontWeight:700, color:C.text }}>{v}</span>
          </div>
        ))}
      </div>
      <button onClick={onDone} style={{ width:"100%", padding:"13px", background:C.accentSoft, border:`1px solid ${C.accent}`, borderRadius:13, fontSize:14, fontWeight:700, color:C.accent, cursor:"pointer" }}>Back to Explore</button>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
const USER_ID = "user_" + Math.random().toString(36).slice(2, 8);

export default function App() {
  const [tab, setTab] = useState("home");
  const [spots, setSpots] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(null);
  const [success, setSuccess] = useState(null);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const socketRef = useRef(null);

  // ── Connect socket & load initial data ──
  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));

    socket.on("spots:snapshot", (data) => {
      setSpots(data);
      setLoading(false);
    });

    // Real-time availability update
    socket.on("spot:updated", ({ spotId, available }) => {
      setSpots(prev => prev.map(s => s.id === spotId ? { ...s, available } : s));
    });

    socket.emit("user:join", USER_ID);

    // Fallback: load via HTTP if socket is slow
    const fallback = setTimeout(() => {
      if (loading) {
        spotsApi.getAll().then(d => { setSpots(d.spots); setLoading(false); }).catch(() => setLoading(false));
      }
    }, 3000);

    return () => {
      clearTimeout(fallback);
      socket.off("spots:snapshot");
      socket.off("spot:updated");
    };
  }, []);

  const loadBookings = useCallback(() => {
    bookingsApi.getUserBookings(USER_ID).then(d => setBookings(d.bookings)).catch(() => {});
  }, []);

  useEffect(() => { if (tab === "bookings") loadBookings(); }, [tab, loadBookings]);

  const filtered = spots.filter(s => {
    if (filter === "Available") return s.available > 0;
    if (filter !== "All") return s.type === filter;
    if (search) return s.name.toLowerCase().includes(search.toLowerCase()) || s.area.toLowerCase().includes(search.toLowerCase());
    return true;
  });

  return (
    <div style={{ display:"flex", justifyContent:"center", alignItems:"center", minHeight:"100vh", background:"#050810", fontFamily:"'DM Sans','Segoe UI',sans-serif" }}>
      {/* Phone shell */}
      <div style={{ width:390, height:780, background:C.bg, borderRadius:44, overflow:"hidden", position:"relative", boxShadow:"0 40px 120px #000000CC, 0 0 0 2px #1E2D3D" }}>
        {/* Status bar */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"14px 22px 6px", fontSize:12, fontWeight:700, color:C.text }}>
          <span>9:41</span>
          <div style={{ width:110, height:26, background:"#000", borderRadius:20, position:"absolute", left:"50%", transform:"translateX(-50%)", top:0 }} />
          <ConnectionBadge connected={connected} />
        </div>

        {/* Scrollable content */}
        <div style={{ height:"calc(100% - 100px)", overflowY:"auto", overflowX:"hidden", position:"relative" }}>
          {success ? (
            <SuccessScreen booking={success} onDone={() => { setSuccess(null); setTab("home"); loadBookings(); }} />
          ) : tab === "home" ? (
            <div style={{ padding:"6px 18px 20px" }}>
              {/* Header */}
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
                <div>
                  <div style={{ fontSize:11, color:C.muted }}>Good afternoon 👋</div>
                  <div style={{ fontSize:19, fontWeight:800, color:C.text }}>Find Parking</div>
                </div>
                <div style={{ width:38, height:38, borderRadius:"50%", background:`linear-gradient(135deg,${C.accent},#00C488)`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:14, fontWeight:800, color:C.bg }}>JM</div>
              </div>

              {/* Search */}
              <div style={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:13, padding:"9px 12px", display:"flex", alignItems:"center", gap:7, marginBottom:12 }}>
                <span style={{ color:C.muted }}>🔍</span>
                <input value={search} onChange={e => { setSearch(e.target.value); setFilter("All"); }} placeholder="Search spot or area…" style={{ background:"none", border:"none", outline:"none", fontSize:13, color:C.text, width:"100%" }} />
                {search && <button onClick={() => setSearch("")} style={{ background:"none", border:"none", color:C.muted, cursor:"pointer", fontSize:14 }}>✕</button>}
              </div>

              {/* Map */}
              {loading ? (
                <div style={{ height:260, background:C.card, borderRadius:20, display:"flex", alignItems:"center", justifyContent:"center", border:`1px solid ${C.border}` }}>
                  <div className="spin" style={{ width:36, height:36, borderRadius:"50%", border:`3px solid ${C.border}`, borderTop:`3px solid ${C.accent}` }} />
                </div>
              ) : (
                <MapView spots={spots} selected={selected} onSelect={s => { setSelected(s); setBooking(s); }} />
              )}

              {/* Stats */}
              <div style={{ display:"flex", gap:8, margin:"12px 0" }}>
                {[
                  { l:"Spots", v: spots.length, i:"🅿️" },
                  { l:"Available", v: spots.filter(s=>s.available>0).length, i:"✅" },
                  { l:"Avg Price", v:"KES 123", i:"💳" },
                ].map(stat => (
                  <div key={stat.l} style={{ flex:1, background:C.card, border:`1px solid ${C.border}`, borderRadius:11, padding:"9px 6px", textAlign:"center" }}>
                    <div style={{ fontSize:15 }}>{stat.i}</div>
                    <div style={{ fontSize:14, fontWeight:800, color:C.accent }}>{stat.v}</div>
                    <div style={{ fontSize:9, color:C.muted }}>{stat.l}</div>
                  </div>
                ))}
              </div>

              {/* Filters */}
              <div style={{ display:"flex", gap:6, marginBottom:10 }}>
                {["All","Mall","Office","Available"].map(f => (
                  <button key={f} onClick={() => { setFilter(f); setSearch(""); }} style={{ padding:"5px 12px", borderRadius:20, fontSize:11, fontWeight:700, background:filter===f?C.accent:C.card, color:filter===f?C.bg:C.muted, border:`1px solid ${filter===f?C.accent:C.border}`, cursor:"pointer", transition:"all 0.15s" }}>{f}</button>
                ))}
              </div>

              <div style={{ fontSize:11, color:C.muted, marginBottom:8 }}>{loading ? "Loading…" : `${filtered.length} location${filtered.length!==1?"s":""} · updates live`}</div>

              {filtered.map(s => <SpotCard key={s.id} spot={s} onClick={s => { setSelected(s); setBooking(s); }} />)}
            </div>

          ) : tab === "bookings" ? (
            <div style={{ padding:"14px 18px" }}>
              <div style={{ fontSize:19, fontWeight:800, color:C.text, marginBottom:14 }}>My Bookings</div>
              {bookings.length === 0 ? (
                <div style={{ textAlign:"center", padding:"40px 20px" }}>
                  <div style={{ fontSize:36, marginBottom:10 }}>🅿️</div>
                  <div style={{ fontSize:14, color:C.muted }}>No bookings yet</div>
                  <button onClick={() => setTab("home")} style={{ marginTop:14, padding:"10px 22px", background:C.accentSoft, border:`1px solid ${C.accent}`, borderRadius:10, fontSize:13, fontWeight:700, color:C.accent, cursor:"pointer" }}>Find Parking</button>
                </div>
              ) : bookings.map(b => (
                <div key={b.id} style={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:15, padding:14, marginBottom:10 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", marginBottom:8 }}>
                    <span style={{ fontSize:10, color:C.muted, fontFamily:"monospace" }}>{b.id}</span>
                    <span style={{ fontSize:9, fontWeight:700, padding:"2px 9px", borderRadius:20, background:b.status==="confirmed"?"#00E5A015":"#1E2D3D", color:b.status==="confirmed"?C.accent:C.muted }}>
                      {b.status === "confirmed" ? "● Active" : b.status === "cancelled" ? "✕ Cancelled" : "✓ Done"}
                    </span>
                  </div>
                  <div style={{ fontSize:14, fontWeight:700, color:C.text, marginBottom:4 }}>{b.spotName}</div>
                  <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, color:C.muted }}>
                    <span>🚗 {b.vehiclePlate}</span>
                    <span>⏱ {b.hours}hr{b.hours>1?"s":""}</span>
                    <span style={{ color:C.accent, fontWeight:700 }}>KES {b.total}</span>
                  </div>
                </div>
              ))}
            </div>

          ) : (
            <div style={{ padding:"14px 18px" }}>
              <div style={{ fontSize:19, fontWeight:800, color:C.text, marginBottom:18 }}>Account</div>
              <div style={{ background:`linear-gradient(135deg,${C.accent}18,${C.blue}0a)`, border:`1px solid ${C.accent}25`, borderRadius:18, padding:18, marginBottom:18, display:"flex", alignItems:"center", gap:12 }}>
                <div style={{ width:52, height:52, borderRadius:"50%", background:`linear-gradient(135deg,${C.accent},#00C488)`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:20, fontWeight:800, color:C.bg }}>JM</div>
                <div>
                  <div style={{ fontSize:16, fontWeight:800, color:C.text }}>James Mwangi</div>
                  <div style={{ fontSize:11, color:C.muted }}>+254 712 345 678</div>
                  <div style={{ fontSize:10, color:C.accent, marginTop:2 }}>⭐ Premium Member</div>
                </div>
              </div>
              {[
                { i:"🚗", l:"My Vehicles", s:"Toyota Vitz · KBX 123D" },
                { i:"💳", l:"M-Pesa Linked", s:"+254 712 345 678" },
                { i:"🎁", l:"Loyalty Points", s:"480 pts · Redeem for free hour" },
                { i:"🔔", l:"Notifications", s:"Spot alerts enabled" },
                { i:"📊", l:"My Stats", s:"23 parkings · 14.5 hrs saved" },
                { i:"🔒", l:"Security", s:"PIN & biometric enabled" },
              ].map(x => (
                <div key={x.l} style={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:13, padding:"12px 14px", marginBottom:8, display:"flex", alignItems:"center", gap:11 }}>
                  <span style={{ fontSize:18 }}>{x.i}</span>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13, fontWeight:700, color:C.text }}>{x.l}</div>
                    <div style={{ fontSize:10, color:C.muted }}>{x.s}</div>
                  </div>
                  <span style={{ color:C.muted }}>›</span>
                </div>
              ))}
            </div>
          )}

          {/* Booking modal */}
          {booking && !success && (
            <BookingModal
              spot={booking} userId={USER_ID}
              onClose={() => { setBooking(null); setSelected(null); }}
              onSuccess={b => { setSuccess(b); setBooking(null); }}
            />
          )}
        </div>

        {/* Bottom nav */}
        <div style={{ position:"absolute", bottom:0, left:0, right:0, background:C.card, borderTop:`1px solid ${C.border}`, display:"flex", height:72, paddingBottom:8 }}>
          {[{ id:"home", icon:"🗺️", label:"Explore" }, { id:"bookings", icon:"🅿️", label:"Bookings" }, { id:"account", icon:"👤", label:"Account" }].map(t => (
            <button key={t.id} onClick={() => { setTab(t.id); setBooking(null); }} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:3, background:"none", border:"none", cursor:"pointer", position:"relative" }}>
              <div style={{ fontSize:19, filter:tab===t.id?"none":"grayscale(1) opacity(0.4)" }}>{t.icon}</div>
              <div style={{ fontSize:10, fontWeight:tab===t.id?700:500, color:tab===t.id?C.accent:C.muted }}>{t.label}</div>
              {tab===t.id && <div style={{ width:18, height:3, borderRadius:2, background:C.accent, position:"absolute", bottom:8 }} />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
