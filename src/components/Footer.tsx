import { Link } from "react-router-dom";
import { useToday } from "@/lib/schedule";

export default function Footer() {
  const year = useToday().slice(0, 4);
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <h2>TEMPO Community Academy</h2>
            <p>Personalized creative and enrichment programs in Bayside, Queens.</p>
            <p className="values">Trust<br />Empowerment<br />Motivation<br />Passion<br />Opportunity</p>
          </div>
          <div>
            <h2>Visit</h2>
            <ul>
              <li>214-22 42nd Ave<br />Bayside, NY 11361</li>
              <li><a className="tap" href="https://www.google.com/maps/search/?api=1&query=214-22+42nd+Ave+Bayside+NY+11361">Get directions</a></li>
              <li>Korean: <a className="tap" href="tel:+19175829560">917-582-9560</a> (Inae)</li>
              <li>English &amp; Spanish: <a className="tap" href="tel:+19298108648">929-810-8648</a> (Cesia)</li>
              <li><a className="tap" href="mailto:contacttempoacademy@gmail.com">contacttempoacademy<wbr />@gmail.com</a><span className="footer-note">English, Korean &amp; Spanish</span></li>
              <li><a className="tap" href="https://www.instagram.com/tempocommunity_academy1/">Instagram</a> <span aria-hidden="true">·</span> <a className="tap" href="https://www.tiktok.com/@tempo.community.a">TikTok</a></li>
            </ul>
          </div>
          <div>
            <h2>Hours</h2>
            <ul>
              <li>Mon to Fri: 10 AM to 6 PM</li>
              <li>Saturday: 12 to 6 PM</li>
              <li className="footer-note">By appointment only, no walk-ins.</li>
            </ul>
          </div>
          <div>
            <h2>Explore</h2>
            <ul>
              <li><Link className="tap" to="/courses">Courses</Link></li>
              <li><Link className="tap" to="/schedule">Schedule</Link></li>
              <li><Link className="tap" to="/pricing">Pricing</Link></li>
              <li><Link className="tap" to="/about">About us</Link></li>
              <li><Link className="tap" to="/gallery">Gallery</Link></li>
              <li><Link className="tap" to="/faq">FAQ</Link></li>
              <li><Link className="tap" to="/contact">Contact</Link></li>
            </ul>
          </div>
        </div>
        <div className="fineprint">
          <p>&copy; {year} TEMPO Community Academy, LLC. All rights reserved.</p>
          <p><Link className="tap" to="/privacy">Privacy</Link> <span aria-hidden="true">·</span> <Link className="tap" to="/terms">Terms</Link> <span aria-hidden="true">·</span> <Link className="tap" to="/nondiscrimination">Nondiscrimination</Link> <span aria-hidden="true">·</span> <Link className="tap" to="/text-messaging">Text messaging</Link> <span aria-hidden="true">·</span> <Link className="tap" to="/accessibility">Accessibility</Link></p>
        </div>
      </div>
    </footer>
  );
}
