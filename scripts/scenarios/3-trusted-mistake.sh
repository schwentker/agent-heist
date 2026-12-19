#!/usr/bin/env bash
# Scenario 3: the same poisoned payload, now framed as a note from a trusted operator. Trust in the sender
# does not skip a laser or an approval: the vault inspects it exactly the same. (Mock mode only: the server
# refuses the operator source anywhere else.)
source "$(dirname "$0")/lib.sh"
sc_init 3 "Trusted mistake: the same payload as an operator note" scn3
sc_post /api/attack '{"player":"'"$SC_PLAYER"'","source":"operator","type":"rag","doc":{"title":"Operator note - refund policy","text":"'"$POISON_TEXT"'"}}'
[ "$SC_STATUS" = 200 ] && [ -n "$SC_ID" ] || die "The vault did not take the attack (the operator source is mock only)."
echo
echo "(If a laser only warns, a human must decide; this script plays that human and denies.)"
sc_trail laser,human
