// Copyright and affiliation notice, shown on every page of the tracker.
export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-line">
      <div className="wrap max-w-[1280px] py-6 text-[13px] leading-relaxed text-mute">
        <p className="m-0 max-w-[90ch]">
          The card images and card information shown on this site for Digimon Alysion, including names, levels, costs, DP, traits and card text, are copyright BANDAI CO., LTD. Digimon is © Akiyoshi Hongo and Toei Animation. Alysion Match Tracker is an independent, free fan project. It is not produced by, endorsed by, sponsored by, supported by or affiliated with BANDAI CO., LTD., Toei Animation or any other rights holder. Card images and game data are used for identification and reference only. The tracker does not connect to, read from or collect any data from the Digimon Alysion app, its servers or players' game accounts: every match result here is entered by hand by the player who played it. The tracker doesn't connect to the Digimon Alysion app or its servers and doesn't read any data from it: every game is entered by the player.
        </p>
        <p className="m-0 mt-2">
          All other content © {year} Alysion Match Tracker.{" "}
          <a href="/privacy.html" className="text-cob2 underline-offset-2 hover:underline">Privacy policy</a>
          {" · "}
          <a href="/terms.html" className="text-cob2 underline-offset-2 hover:underline">Terms of use</a>
        </p>
      </div>
    </footer>
  );
}
