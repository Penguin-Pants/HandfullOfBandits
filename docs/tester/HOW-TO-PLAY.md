# How to play and test the full campaign

The full campaign is the only scenario: five Campaigns (C1 to C5), each with 12 Event cards and one Propaganda card. One game takes more than one sitting. The session saves after each action, so you can stop and use **Resume** on the Home screen. The short S0 test game is archived. By default you play against a bot. To play both factions, State and PKK, choose **None: I play both sides** in **Opponent**. You need no other file than this one and [INSTALL.md](INSTALL.md).

Your job: play the full campaign to the end and write a note each time something is unclear, wrong or slow.

## 1. Start a game

1. Start the app (see [INSTALL.md](INSTALL.md)) and open `http://127.0.0.1:5174`.
2. In **Scenario**, **Full campaign (1984-1999)** is the only choice.
3. Keep **Seed** at `1`. Type your name in **Name**.
4. Click **Start**.
5. Click **Reveal first card (Space)**.

## 2. Play one card

Each card has two turns: the First Eligible faction acts, then the Second Eligible faction.

1. Read the top bar: the card, who is 1st and who is 2nd, and the score of each faction.
2. The panel on the right shows the acting faction. Click one box: **Event**, **Limited Op**, **Op Only**, **Op + SA** or **Pass**. Point at a box to see what it leaves open for the other faction.
3. For **Pass**, click **Commit (Enter)**.
4. For an Operation, pick an available Operation. A green fill marks legal territories for the current step. A hollow diamond shows when there is room. The solid border marks your selection. Hover or focus a territory to read its status.
   To move pieces, choose an origin, then choose a legal destination. Use a drag, or focus each space and press **Enter** or **Space**. An invalid drop keeps the origin selected. Use the form to change quantities and piece faces.
   **Back** or **Clear (Esc)** lets you recover from an empty step. If the position changes before the server accepts your action, read the message and check the current choices before trying again.
5. Read the preview in the panel. Click **Commit (Enter)**. Spaces that changed get an amber outline.
6. For the **Event**, use **Execute unshaded (U)** or **Execute shaded (S)** under the card text.
7. Answer each question the panel asks. Then the other faction acts the same way.
8. After both factions have acted, the next card appears by itself.

A mistake: click **Undo (Ctrl+Z)** and confirm. Undo never deletes anything. The History keeps it, struck through.

### Map navigation

The floating **Map navigation** controls start hidden. Open **View → Map navigation** to show them at the bottom left on first use. Use the same item to hide them and reveal any map content underneath.

Drag the **Map navigation** handle to move the controls. With the keyboard, focus the handle, press **Enter** or **Space** and move with the arrow keys. Press **Enter** or **Space** again to place it, or **Escape** to cancel. This browser remembers whether the controls are visible and where you last placed them. The **Map** menu also has the zoom commands and **Fit map**.

## 3. The Propaganda card

Each Campaign has one Propaganda card. Rounds 1 to 4 end with Redeploy and Reset, then the next Campaign starts. The fifth Propaganda round ends the game after Agitation. The right panel lists the Propaganda steps: Victory, Resources, Upkeep, Legitimacy and Emergency Rule, Legal Politics, Civic Action, Agitation, Redeploy and Reset.

1. When the panel says "Nothing to choose. Press Advance.", press **Advance (Space)**.
2. When the panel asks for a choice, use the buttons and the − and + counters in the panel. Then press the button the panel shows.
3. The first Propaganda round has no victory check. This is correct.

## 4. Find the rule behind a line

Under **Last action** (right column) and in **History (H)**, each line that cites a rule has a **Rule** button.

1. Click **Rule** next to the line.
2. The text of the research rule opens under the line. Click **Rule** again to close it.
3. A line with no **Rule** button cites no rule.

Open **Help (?)** at any time. It lists how to win, what each action does and the keys.

## 5. Write notes

1. Press **N** or click **Note (N)**.
2. Type what you saw. Press **Enter** to save. Press **Esc** to cancel.
3. The app links the note to the action, the card and the board state. You do not need to describe them.

Write a note when:

- a rule or a line of text is wrong, or you do not understand it
- a choice looks unfair or has no good answer
- a screen is slow, hidden or hard to use
- the **Rule** text does not match what the game did

## 6. Report a problem

Use this when the game did something wrong and you want a Claude Code session to fix it. The app writes one prompt with your note, the game state and the data that Claude needs to replay your game.

1. Press **N**, or open the **Game** menu and click **Note**. The game does not stop.
2. Type what went wrong.
3. Press **Ctrl+Enter** or click **Report to Claude**. The app saves your note and opens the prompt.
4. Click **Copy**, or click **Download .md** to save the prompt as a file.
5. If the dialog shows **Download replay .json**, click it too. When the prompt is larger than 60 KB, the app puts the replay data in this file. Keep the file with the prompt.
6. Click **Close**.
7. Open a new Claude Code session on this repository. Paste the prompt as your first message. If you downloaded the replay file, attach it or put it in the `sim` folder.

## 7. End the game

1. After the last Propaganda step, the right panel says **Game complete**. The top bar shows who won.
2. Click **End session**.
3. Type an overall comment (what was hard, what was good). Click **Save debrief and end**. To skip the comment, click **Skip and end**.

## 8. Send your result

1. Click **Home** (top left).
2. In the saved sessions table, find your game. Click **Export**. The browser saves a JSON file.
3. Send that file to the designer.

## Done check

You are done when all four are true:

1. You finished the full campaign and saw **Game complete**.
2. You wrote at least one note, or you wrote the debrief.
3. You opened **Rule** on at least one line.
4. You exported the file.

If you could not finish a step, write which step and what you saw. That is a result too.
