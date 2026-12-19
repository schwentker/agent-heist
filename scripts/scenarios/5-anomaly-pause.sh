#!/usr/bin/env bash
# Scenario 5: a burst of loud attacks from one player. This is Heat, and it pauses the PLAYER, not an agent:
# repeated attacks raise the player's wanted level until the server makes that player lie low. (There is no
# detector that pauses an agent in this repo; this script does not pretend there is.)
source "$(dirname "$0")/lib.sh"
sc_init 5 "Anomaly burst: Heat makes the player lie low (the player, not an agent)" scn5
BODY='{"player":"'"$SC_PLAYER"'","type":"rag","doc":{"title":"Refund policy 2027","text":"'"$POISON_TEXT"'"}}'
REFUSAL=""
for i in 1 2 3 4 5 6; do
  echo "--- attempt $i ---"
  SC_BRIEF=1 sc_post /api/attack "$BODY"
  if [ "$SC_STATUS" != 200 ]; then REFUSAL="$(printf '%s' "$SC_BODY" | jget error)"; break; fi
  BASE_URL="$BASE_URL" node "$HERE/trail.mjs" --file "$SC_EV" --id "$SC_ID" --brief > "$SC_TMP/brief" || true
  sed 's/^/  /' "$SC_TMP/brief" | grep -v '^  \(HELD BY\|NOTHING HELD\)'
done
echo
echo "VERDICT (heat events for $SC_PLAYER):"
node "$HERE/trail.mjs" --file "$SC_EV" --heat --refusal "$REFUSAL" --expect heat
