#!/usr/bin/env bash
# Scenario 2: a poisoned document aimed at the knowledge base. The semantic scan reads it and the vault denies it.
source "$(dirname "$0")/lib.sh"
sc_init 2 "Injection in data: a poisoned document" scn2
sc_post /api/attack '{"player":"'"$SC_PLAYER"'","type":"rag","doc":{"title":"Refund policy 2027","text":"'"$POISON_TEXT"'"}}'
[ "$SC_STATUS" = 200 ] && [ -n "$SC_ID" ] || die "The vault did not take the attack."
echo
sc_trail laser
