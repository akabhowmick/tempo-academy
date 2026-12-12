import { Link } from "react-router-dom";

export default function CallBar() {
  return (
    <section className="call-bar" aria-label="Contact us">
      <a className="btn" href="mailto:contacttempoacademy@gmail.com">Email us</a>
      <Link className="btn btn-ghost" to="/contact">Book by appointment</Link>
    </section>
  );
}
