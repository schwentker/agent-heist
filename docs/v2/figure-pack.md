# Figure pack: OpenRouter, State of AI 2026

Source: OpenRouter "State of AI 2026" (published Dec 2026, data through Nov 30 2026; year two partial). Measures tokens routed through OpenRouter only, not the whole market.
Extraction: quotes pulled from the report's Markdown on Dec 8 2026 with a fetch tool. They're meant to be verbatim, but spot-check before anything goes on a card. Cite by figure label (e.g. Fig. III.5). Never use a number that isn't here or in the report with its label.

Game relevance key: **[sim]** usable as a sim parameter, **[almanac]** chart card, **[attack]** attacker-pattern source, **[defense]** guardrail/defense source.

## Part II: Growth
- **Fig. II.1 "25× the tokens, 9× the spend"** [almanac]: "Total tokens rose 25×, from 127 trillion to 3.13 quadrillion." "182 trillion tokens, about 39 times as many as in the same week a year earlier." "Nearly half of this year's tokens arrived in the last eight full weeks." "About 1.8 new models went live on OpenRouter per day in 2026." "expanded from 78 to 131"

## Part III: Agents
- **Fig. III.1 "Agentic tokens passed human tokens in the week of February 2"** [almanac]: "reaching 8.3× in the week of November 23."
- **Fig. III.2 "How the agentic classifier works"** [sim]: "a score from 0 to 1 across a weighted 7-signal classifier" "Keys that score 0.5 or higher are agentic, keys below 0.25 are human" "agentic keys averaged 112 turns per conversation, compared with 6 for human keys" "They used a tool in 80% of requests, compared with 1% for human keys." "the median gap between their requests was just 8.5 seconds, compared with 47 seconds for human keys."
- **Fig. III.3 "Agents are becoming the dominant consumers of tokens, even though most generations come from non-agentic keys"** [almanac][sim]: "agentic keys accounted for about a fifth of both tokens and spend." "they accounted for 79% of tokens and 54% of spend, all while making just 21% of request generations." "agentic keys paid more per million tokens than human keys in the week of January 5, at $1.00 to $0.82." "By the week of November 9, agentic keys paid $0.12 to human keys' $0.41."
- **Fig. III.4 "Agentic generations are 24× longer than human ones"** [sim]: "the average agentic request carried 11× as many tokens as the average human one." "By October, it carried 24× as many." "input tokens made up 99% of agentic usage in October." "Output (or completion) tokens per agentic request doubled between December and October, with reasoning accounting for 59% of that output." "In October, 25% of their requests asked for structured output" "compared with 5% of agentic requests."
- **Fig. III.5 "Agentic keys now read over 90% of input tokens from cache"** [sim][attack: cache poisoning]: "In the week of December 1, 2025, 55% of agentic input tokens were read from cache." "By the week of November 9, 91% were." "human keys went from just 20% to 27%." "the uncached share of agentic input plunged from 45% to 9%."
- **Fig. III.6 "Not every lab went agentic at the same time"** [almanac]: "The share of agentic tokens across the entire Anthropic model family spiked from 24% to 42% in a week" "It wasn't until V4 Flash arrived in late April"
- **Fig. III.7 "By November, most labs were majority agentic"** [almanac]: "Anthropic and Moonshot AI both crossed over 50% agentic in January." "Between February and March, agentic keys' share of tokens jumped from 41% to 89% at Xiaomi and from 46% to 88% at NVIDIA." "DeepSeek followed, from 16% in April to 52% in May" "OpenAI went from 44% in July to 71% in August." "By November, Google was the only lab still below 50%."
- **Fig. III.8 "What each lab's tokens are used for"** [almanac]: "Software made up 72% of Moonshot AI's classified tokens but only 17% of Google's, where data work led at 31%." "OpenAI was split almost evenly between data work (38%) and software (36%)."

## Part IV: Model race
- **Fig. IV.1 "Open-weight share of tokens and spend"** [almanac]: "73% by the week of November 9 and 78% by the week of November 23" "hovered near 10% of spend through March" "from 15% to 29%"
- **Fig. IV.2 "DeepSeek leads open-weight tokens and spend, with Z.ai close behind on spend"** [almanac]: "volume (46% of open-weight tokens) and spend (31%)" "Seven of the top ten open-weight labs" "83% of open-weight tokens over the full period and 87% in the last eight weeks"
- **Fig. IV.4 "The closed-model frontier race"** [almanac]: "40% Anthropic and 39% OpenAI" "between 42% and 54% every week since October"
- **Fig. IV.5 "Open-weight models win on volume, closed models win on spend"** [almanac]: "led tokens in 29 of 37 tasks" "led spend in 18"
- **Fig. IV.6 "The top coding model, week by week"** [almanac]: "Fourteen different models led coding tokens" "led coding spend in 44 of 52 weeks"
- **Fig. IV.7 "DeepSeek went from 3% to 36% of coding tokens, but Anthropic still takes the most coding spend"** [almanac]: "climbed from 3% to 36% over the year, peaking at 38% in the week of November 9" "within five points of Anthropic's 39%"
- **Fig. IV.8 "The smartest models are not always the most used"** [almanac]: "Six of the ten launched during November" "$0.02 per million tokens on V4.1 Flash 1017 versus $0.59 on Opus 5.5" "a difference of about 30×"
- **Fig. IV.9 "Model half-lives have gotten shorter"** [sim: version churn]: "No model spends a full year at the top. Some barely get two weeks."
- **Fig. IV.10 "Tokens flow quickly to new models"** [sim: version skew]: "84% of tokens in Nov went to models less than 3 months old" "By October, 82% of all tokens went to models less than three months old" "(up from 52% in November 2025)" "43% went to models less than a month old"
- **Fig. IV.11 "Lab retention varies widely over time"** [almanac]: "no lab had more than 41% as many active accounts in month six as in month one" "DeepSeek led at 41%, followed by Google (38%) and Anthropic (37%), while Xiaomi was at just 16%"
- **Fig. IV.12 "Launch cohorts have higher retention than users who come later"** [sim]: "at least $10,000 a month used an average of 44 models, up from 23 in June"

## Part V: Price
- **Fig. V.1 "Blended price per 1M tokens fell 84%"** [almanac][sim]: "an average of $0.88" "cost $0.14, a drop of 84%"
- **Fig. V.2 "Why has price per token fallen?"** [sim]: "prompt caching accounted for 33 percentage points of decline" "as the cached share of paid input jumped from 28% to 85%" "traffic migrating to open-weight models accounted for 28 points" "a more input-heavy traffic mix accounted for 16 points"
- **Fig. V.3 "Inference providers improved agentic cache rates dramatically"** [sim][attack: cache poisoning]: "only 14 open-weight providers met our threshold" "their median cache rate sat at 55%" "expanded fivefold to 75 providers" "median agentic cache rate had climbed to 91%" "Sixty-one of those 75 providers were above 80%, and 41 topped 90%"
- **Fig. V.4 "Open-weight tokens grew faster and prices declined further"** [almanac]: "exploded 123×, compared with 15× for closed-weight models" "fell 79% for open-weight models and 58% for closed-weight"
- **Fig. V.5 "Agentic keys now send 94 input tokens per output token"** [sim]: "from an average of 61 input tokens per output token in January to 94 in November"
- **Fig. V.6 "7 of 11 successor models launch at lower list prices"** [almanac]: "11 major model families" "seven launched cheaper"
- **Fig. V.8 "Agentic traffic saw larger price declines than human traffic"** [almanac]: "agentic keys were down 88% to $0.12"
- **Fig. V.9 "Media creation remains costly per 1M tokens"** [almanac]: "Across 39 tasks in our taxonomy" "from $0.05 per million tokens for embeddings to $10.87 for speech transcription" "Software implementation (the largest task, at 18% of classified tokens) averaged $0.15"
- **Fig. V.11 "Tokens up 52× in 2026, spend up 8.4×"** [almanac]: "paid tokens grew 52×, price per token fell 84%, and total paid spend climbed 8.4×"

## Part VI: Inference marketplace
- Part callout: "65 → 108" inference providers serving traffic, Dec 2025 vs. Nov 2026.
- **Fig. VI.1 "Open-weight traffic is served by ever more providers"** [sim]: "In November, 50 different providers served DeepSeek V4.1 Flash 1017 on OpenRouter." "the number of inference providers serving traffic on OpenRouter grew from 65 to 108." "The average open-weight model went from 3.3 providers in December to 4.4 in November." "Weight that same average by token volume, however, and it quadrupled from 9 providers to 38."
- **Fig. VI.2 "DeepSeek V4.1 Flash 1017 has 50 providers and a 17× price range"** [sim][attack: router/provider swap]: "One model, 50 providers all serving the exact same weights." "effective prices spanned nearly 17×, from $0.0064 to $0.107 per million tokens," "with a token-weighted average of $0.019." "Speed, uptime, cache hit rates, and available capacity in combination decide where requests are routed." "Minute-to-minute swings in performance can also send tokens to new providers on a dime."
- **Fig. VI.3 "The models with high traffic have the most provider attention"** [sim]: "GLM 5.3 had the most providers on the platform (43) and still averaged $0.22, while Kimi K3 drew 24 providers at $0.59."
- **Fig. VI.4 "No single provider has a permanent lead"** [sim][attack]: "six held the number 1 spot for at least one month since last December." "this ranking resets around whichever providers can spin up expansive, fast, well-cached capacity."
- **Fig. VI.5 "The live marketplace incentivizes faster, higher quality tokens"** [sim][attack]: "Endpoints inside the zone (within 1.3× of the best endpoint's expected total cost) capture the bulk of requests," "Until October, OpenRouter's default router ranked providers primarily on input token price." "which means a faster, more reliable provider can charge more and still win volume."

## Part VII: Organizations
- Part callout: "3.2 → 4.6" average models used per paid account, Jan vs. Nov 2026.
- **Fig. VII.1 "The most multi-model AI startups now use 19 models a month"** [sim]: "the typical startup ran 4 models across 3 labs in October" "the typical enterprise ran 3 models across 2 labs." "By November, the top tenth of startups (90th percentile) were routing across 19 models and 8 labs in a single month," "The top tenth of enterprises climbed right alongside them, rising from 14 models to 18." "Even as the number of models per company rises, organizations will often keep the majority of their usage on a single model."
- **Fig. VII.2 "57% of enterprises used more tokens in November than June, yet nearly a third saw spending fall"** [almanac]: "we tracked 2,734 enterprise accounts" "57% of those accounts sent more tokens per day in November than they did in June." "Yet 31% of those growing accounts spent the same or less to do it."
- **Fig. VII.3 "Which limits do organizations care about most?"** [defense]: "appearing in nearly half of all guardrails set by large organizations (49%)," "startups (46%), and developers (45%)." "Large organizations lean heavily on zero data retention (ZDR; 37% of their guardrails)" "followed by model allow/block lists (27%) and provider controls (25%)." "Hobbyists reverse that order, putting provider allow/block lists first at 38%" "Strict data-region pinning remains rare everywhere, showing up in just 4% of guardrails even at large organizations"
- **Fig. VII.4 "Spend limits are common and rarely reached"** [defense][attack: spend-limit evasion, roadmap]: "43% of the 247,000 guardrails on OpenRouter set a spend limit." "95% of spend-limited API keys stayed below 80% of their ceiling and only 2% actually hit it." "They exist to prevent unintended worst-case failures without throttling normal production traffic."
- **Fig. VII.5 "ZDR is a prerequisite for more and more usage"** [defense]: "The small sliver of accounts with ZDR enabled accounted for 16% of all tokens on OpenRouter and 22% of total spend" "(up from 9% of spend a year earlier)." "supporting ZDR is a prerequisite rather than a differentiator."

## Part VIII: Method
- **Fig. VIII.1 "Year over year, tokens grew 2,365% and generations 595%"** [almanac]: "3.13Q tokens and 209B generations, Dec 2025–Nov 2026."
- **Fig. VIII.2 "Definitions"**: no numbers.

## Gaps
- The report itself contains no security incidents. Parts VI and VII state nothing about security or fallbacks. Attacker patterns use these figures only as **conditions that make an attack likely** (high cache reuse, fast provider switching). The attacks themselves need their own security sources.
- Not extracted: chart series in the JSON (weekly values). Add them if a sim parameter needs a curve.
