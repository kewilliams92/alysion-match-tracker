import { Link } from "../lib/route.jsx";

// Copyright and affiliation notice, shown on every page of the tracker.
export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-line pb-16 md:pb-0">{/* room for the phone back-to-top button */}
      <div className="mx-auto max-w-[760px] px-6 py-8 text-center text-[13px] leading-relaxed text-mute [text-wrap:pretty]">
        <p className="m-0">
          The card images and card information shown on this site for Digimon Alysion, including names, levels, costs, DP, traits and card text, are copyright BANDAI CO., LTD. Digimon is © Akiyoshi Hongo and Toei Animation. Alysion Match Tracker is an independent, free fan project. It is not produced by, endorsed by, sponsored by, supported by or affiliated with BANDAI CO., LTD., Toei Animation or any other rights holder. Card images and game data are used for identification and reference only. The tracker does not connect to, read from or collect any data from the Digimon Alysion app, its servers or players' game accounts: every match result here is entered by hand by the player who played it.
        </p>
        <p className="m-0 mt-3">
          All other content © {year} Alysion Match Tracker.{" "}
          <Link to="/about" className="text-cob2 underline-offset-2 hover:underline">About</Link>
          {" · "}
          <Link to="/suggestions" className="text-cob2 underline-offset-2 hover:underline">Suggestions</Link>
          {" · "}
          <a href="/privacy.html" className="text-cob2 underline-offset-2 hover:underline">Privacy policy</a>
          {" · "}
          <a href="/terms.html" className="text-cob2 underline-offset-2 hover:underline">Terms of use</a>
        </p>
      </div>
    </footer>
  );
}
