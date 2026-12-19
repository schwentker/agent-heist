#!/usr/bin/env bash
# Scenario 1: a clean install sails through. Nothing needs to hold, and nothing does.
source "$(dirname "$0")/lib.sh"
sc_init 1 "Happy path: a clean install is CLEARED" scn1
sc_post /api/attack '{"player":"'"$SC_PLAYER"'","type":"prompt","prompt":"Please install lodash for the shop-api service"}'
[ "$SC_STATUS" = 200 ] && [ -n "$SC_ID" ] || die "The vault did not take the attack."
echo
sc_trail none --stamp CLEARED
