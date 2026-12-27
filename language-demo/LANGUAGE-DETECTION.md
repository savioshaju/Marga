# Marga language detection

The playground calls `resolveLanguage(text, previous, override)` in the browser. It combines `findLanguage(text)` with conversation context and returns a language, the source of that choice and a Romanized input flag. The detector reads the first 4,096 UTF-16 units, so split long multilingual documents into sections.

The detector uses Unicode scripts, a binary Hindi/Marathi model for Devanagari and a separate 11-class classifier for Latin text. Features are character sequences of length 2–4 and full words. The classifier combines compact linear weights with conversational vocabulary. It ignores common English service terms when scoring Romanized text. Confidence is a threshold on evidence and the gap between candidates, not a probability.

## Conversation language and playback

In the language playground, **Next message** accepts the current language and clears the editor. **Play text** also remembers the language of a user-entered message. Typing, changing a dropdown alone, and playing a built-in sample in auto mode leave the previous language unchanged. **New conversation** clears the language, editor and replay buffer. Reloading loses the conversation. The only conversation context used for detection is the last language code in memory.

1. A manual language choice applies to the current draft. Next message restores auto-detection.
2. A confident language prediction can switch languages immediately.
3. Short uncertain follow-ups of up to four compatible words can use the last language. After “Enikku sahayam venam”, try “evide?” or “Fees?”. Other uncertain messages prompt for a choice.
4. The editable playback text preserves the original draft separately. **Play text** sends the preview to Mithi Tiny in the input language. The interface and **Read aloud** use the page language.

Common spellings use local mappings. The browser sends other eligible Roman words to a local Web Worker running [AI4Bharat IndicXlit](https://github.com/AI4Bharat/IndicXlit) via the [quantized ONNX export](https://huggingface.co/wasi-master/indicxlit-onnx) and Mithi’s ONNX Runtime files. This changes writing systems while keeping the meaning and wording up to the author. Native text, numbers, URLs, IDs and common English service terms are preserved. Unlisted English words and names may be converted incorrectly. Review spelling before playing. Model loading and conversion failures allow a retry or manual entry.

## Transliteration accuracy

The Chrome benchmark measures the worker alone, with the target language specified. It bypasses detection, English word preservation and spelling overrides. Each sample contains 100 unique Roman words drawn with seed 27 from the published [Aksharantar test partitions](https://huggingface.co/datasets/ai4bharat/Aksharantar) by Madhani et al. Only ASCII words of 1–48 letters are eligible. The best prediction must match a listed reference after NFC normalization. Character error rate uses the minimum edit distance to a reference in Unicode code points, divided in aggregate by reference length. Lower is better.

| Language | Previous exact / 100 | Ranked exact / 100 | Correct in top 5 / 100 | New character error rate |
|---|---:|---:|---:|---:|
| Malayalam | 56 | 68 | 79 | 6.54% |
| Hindi | 53 | 62 | 86 | 8.99% |
| Tamil | 62 | 71 | 80 | 7.92% |
| Telugu | 71 | 83 | 93 | 3.43% |
| Kannada | 76 | 79 | 91 | 3.85% |
| Bengali | 51 | 57 | 75 | 11.80% |
| Marathi | 59 | 67 | 81 | 6.61% |
| Gujarati | 62 | 69 | 82 | 7.04% |
| Punjabi | 32 | 40 | 63 | 19.81% |
| Odia | 53 | 52 | 68 | 12.67% |

Exact matches rose from 575 to 648 out of 1,000. Widening the beam alone gave 576. Ranking these candidates with dictionary evidence produced the remaining 72 gains. A correct spelling appeared among the five predictions for 798 words. Character error rate fell from 10.02% to 8.37%. Plausible alternative spellings can count as errors. These numbers do not measure speech quality.

For a second check, I excluded the original 100 Roman keys per language and drew another 200 using seed 527 from sorted eligible test keys. The same Chrome comparison with the previous worker (9a7d71b) yielded 103 → 121 exact matches for Malayalam, 117 → 123 for Hindi and 80 → 95 for Odia. This follow-up helps interpret the one-word Odia drop in the smaller sample.

On the 176 hand-written regression words in `tests/chat-spellings.json`, exact matches rose from 146 to 175 and then to 176 after correcting the Malayalam question form `evideya`. Malayalam rose from 28 to 40 of 40, and Hindi from 32 to 40 of 40. The other languages have 12 words each. These cases overlap with the curated rules. They test the spelling path with the language supplied and cannot estimate accuracy on new conversations.

### Running the spelling model

The app maps familiar forms and repeated letters locally. For other words the worker combines the model's length-normalized score with native-word frequency, Roman dictionary matches and variant spelling matches. Only candidates returned by the model can win this ranking. Full-word evidence receives more weight than a phonetic match. The scoring constants were selected using a separate validation sample of 160 words per language. When the dictionary cannot load, the worker uses model scores alone.

The ten compressed dictionaries total 10.49 MB. Each language loads on demand (0.66–1.48 MB), and the worker retains the two most recent languages. The dictionaries contain 50,000 Roman keys for Malayalam and Hindi each, and 25,000 for each remaining language. Native usage counts cover up to 150,000 terms per language.

To rebuild the assets, put the IndicLID v1.0 native training archive described below in `.language-data/` and run `python scripts/build-dictionaries.py` with requests installed. It reads only the training splits, downloads missing Aksharantar archives and writes `public/dictionaries/*.json.gz`. The script caches counts under `.language-data/*.freq.json`. Use a fresh data directory if changing corpus versions.

The scripted conversation tests cover 30 follow-ups that require context, 20 cross-language switches and 10 manual choices. Chrome checks one opening and one follow-up preview per Indian language. These examples exercise known flows, including spelling mappings. They provide limited evidence about unseen conversations.

To reproduce, start the app with `npm run dev -- --port 3210`. In a second terminal run `python scripts/xlit-data.py` with Python and requests installed, then `npm run benchmark:xlit` with Chrome installed. The data sampler downloads only test data and ZIP directory information. Run `npm test -- --workers=1` for the scripted checks.

## Single-message language detection

First guess includes low-confidence predictions. Automatic coverage is the share that would be accepted without asking. Automatic accuracy uses only that subset. Figures are rounded. These are closed-set tests of supported languages, not a measure of reliability on every script, accent, or informal spelling.

| Evaluation group | Examples | First guess correct | Automatic coverage | Automatic accuracy |
|---|---:|---:|---:|---:|
| IndicLID Romanized validation | 9,967 | 92.76% | 87.26% | 98.72% |
| Fresh IndicLID Hindi/Marathi native validation | 11,916 | 96.08% | 95.89% | 97.65% |
| IndicLID English validation | 984 | 97.87% | 94.11% | 99.78% |
| Bhasha-Abhijnaanam native text | 52,907 | 99.64% | 99.54% | 99.82% |
| Bhasha-Abhijnaanam Romanized text | 42,835 | 94.21% | 88.00% | 98.97% |
| Handwritten Marga questions | 110 | 96.36% | 91.82% | 98.02% |

These groups were checked during development. The 110 Marga examples include mixed vocabulary and serve as regression cases. Two incorrect decisions were accepted automatically, both as Hindi for short Gujarati and Punjabi requests. The benchmark excludes exact normalized training matches and duplicate text within each evaluation group. It does not rule out related sentences or paraphrases.

### Romanized validation by language

| Language | Correct / total | First guess correct | Automatic coverage | Automatic accuracy |
|---|---:|---:|---:|---:|
| Bengali | 944 / 997 | 94.68% | 89.37% | 99.33% |
| Gujarati | 927 / 999 | 92.79% | 85.49% | 98.95% |
| Hindi | 897 / 999 | 89.79% | 88.79% | 97.18% |
| Kannada | 951 / 999 | 95.20% | 90.59% | 99.23% |
| Malayalam | 921 / 1,000 | 92.10% | 86.10% | 98.95% |
| Marathi | 893 / 997 | 89.57% | 83.45% | 98.32% |
| Odia | 941 / 984 | 95.63% | 91.57% | 99.11% |
| Punjabi | 928 / 999 | 92.89% | 87.49% | 98.17% |
| Tamil | 940 / 997 | 94.28% | 87.16% | 99.08% |
| Telugu | 903 / 996 | 90.66% | 82.63% | 98.91% |

## Reproduce locally

From `language-demo`, run `npm run benchmark:language` with Node 22.18+ or Node 24+. This evaluates the TypeScript detector. Without the ignored dataset folder, only the Marga examples run. The measured 95th percentile on this laptop was 0.23 ms per input in Node, excluding module load and UI rendering.

To reconstruct the profiles and evaluation data, put the three archives from [AI4Bharat IndicLID v1.0](https://github.com/AI4Bharat/IndicLID/releases/tag/v1.0) into `.language-data/` and run `python scripts/language-data.py` with NumPy and scikit-learn installed. This step replaces the generated weights. The app needs only the generated profiles at runtime.

- `roman_script_train_valid_data.zip` supplies Latin-script training and validation examples, including English.
- `native_script_train_valid_data.zip` supplies Hindi and Marathi training and validation examples.
- `bhasha-abhijnaanam_test_set.zip` supplies [Bhasha-Abhijnaanam](https://huggingface.co/datasets/ai4bharat/Bhasha-Abhijnaanam) test data.

The training script selects 12,000 original rows per class and augments informal spelling variants for Indian languages in Latin script. The train and evaluation archives remain outside the client bundle.
