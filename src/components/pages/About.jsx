import { ArrowRight } from "@untitledui/icons";
import { Button } from "@/components/base/buttons/button";
import { navigate } from "../../lib/route.jsx";
import PageShell from "./PageShell.jsx";

const H2 = ({ children }) => <h2 className="mt-10 font-display text-[26px] leading-tight text-primary">{children}</h2>;
const P = ({ children }) => <p className="m-0 mt-3 text-[17px] leading-relaxed text-secondary [text-wrap:pretty]">{children}</p>;

export default function About({ user }) {
  return (
    <PageShell user={user}>
      <article>
        <h1 className="font-display text-[38px] leading-[1.05] font-bold text-primary md:text-[46px]">About Alysion Match Tracker</h1>
        <p className="m-0 mt-4 text-[20px] leading-relaxed text-secondary [text-wrap:pretty]">
          A free tracker for Digimon Alysion ladder games. Log each game in two taps, then see which matchups you win, which ones you lose, and what the decks at your rank are playing.
        </p>

        <H2>Why it exists</H2>
        <P>Most players have a feeling about their matchups. After fifty games, a feeling and a record can say very different things. The tracker keeps the record, so you can decide what to play, what to practise and when to switch decks based on your own games.</P>

        <H2>How it works</H2>
        <P>After each game, you log your deck, your rank, the deck you played against, who went first and whether you won. Your win rate, matchups and the decks you face update as you go.</P>
        <P>Once you've played a matchup 10 times, it's marked Doing well, Even or Struggling, because a few games can go either way on luck. These describe your own results, which depend on how you play as well as the matchup, so each one is compared with how you usually do with that deck. Download winrate turns your results into an image you can post.</P>

        <H2>Your games stay yours</H2>
        <P>You sign in with Discord, which shares only your username and picture. The tracker never collects your email. Your games are private to your account, you can download all of them as a spreadsheet whenever you like, and you can delete your account from the account menu at any time. The tracker doesn't connect to the Digimon Alysion app or read anything from your game account: every result is entered by the player who played it. The <a href="/privacy.html" className="font-semibold text-primary underline underline-offset-2">privacy policy</a> has the details.</P>

        <H2>Who makes it</H2>
        <P>Alysion Match Tracker is an independent fan project, built and run by a Digimon Alysion player. It's free and has no ads. It isn't made by, endorsed by or affiliated with Bandai.</P>
        <P>Questions? Email <a href="mailto:kewilliamsdev@gmail.com" className="font-semibold text-primary underline underline-offset-2">kewilliamsdev@gmail.com</a>.</P>

        <section className="mt-12 flex flex-col gap-4 rounded-xl bg-primary px-6 py-6 shadow-xs ring-1 ring-secondary sm:flex-row sm:items-center">
          <div className="flex-1">
            <h2 className="font-display text-[24px] leading-tight text-primary">Found a bug or have an idea?</h2>
            <p className="m-0 mt-1 text-[15px] text-tertiary">Suggestions shape what gets built next.</p>
          </div>
          <Button size="lg" color="primary" iconTrailing={ArrowRight} onClick={() => navigate("/suggestions")}>Send a suggestion</Button>
        </section>
      </article>
    </PageShell>
  );
}
