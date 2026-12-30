# Planning a video and its article

Design the picture and the spoken explanation together. For each step, decide what the viewer can see, what the speaker adds and when to leave a moment for the viewer to think. If the narration only reads the screen, rewrite it before recording.

Plan one 2–5 minute video below the title, followed by an illustrated explanation. A reader who skips the video should still be able to follow the example, check the result and understand its limits. Split a second independent question into a separate article rather than adding a second video. A production plan does not create a route or approve a manuscript.

## What goes on screen?

Start with a real observation. Use a repository capture for the file names, a few lines of code for the operation and pen strokes on a clear page for the reasoning. Label decoded or rearranged data as such. Show the result before explaining it.

| What the viewer sees | What the speaker contributes |
| --- | --- |
| A model directory, with three tokenizer files marked | The question those files can answer, not a recital of file extensions |
| Two hand-picked IDs decoded into continuous text | A prediction: will encoding the text recover the original pair? |
| One ID appears instead of two | A short pause, then the observation that the text did not retain the old token boundary |
| The relevant merge and its position in the ordered rules | Why this input merges, and how a tokenizer trainer learns such rules |

Use the source file to explain the model, not to give a tour of the repository. When teaching BPE, distinguish the raw corpus, the sample selected for training and the small example used for a hand calculation. Trace a full input through the trained tokenizer. Keep adding a token to a trained language model separate from learning BPE merges.

## What should the listener hear?

Explain the result as if a colleague were looking at the same screen. Let the speaker vary pace and emphasis. Leave space for an operation or a surprising result without scripting filler words, mistakes or dramatic reactions. Retain the correct spelling in the article and captions even when a speech engine needs a pronunciation hint.

Check mixed Mandarin and English in context before recording the whole piece. For this example, check `Hugging Face`, `tokenizer`, `merges`, `token`, `JSON` (like *Jason*), `BPE` (letter by letter) and the reading of 行 in 一行代码 (*háng*). Listen to an unscored take first, then check it against the picture and the final mix. Retime strokes and captions to the chosen recording. Speech recognition and successful playback cannot approve a voice.

Keep reference recordings, speaker representations, private voice models and audition files outside the public repository. Confirm consent and permitted use before recording or synthesizing a speaker. Review the exact cut, captions, sources, rights and matching article before publication.

## Tokenizer evidence check

**Source:** [Qwen/Qwen3-0.6B, revision `c1899de289a04d12100db370d81485cdf75e47ca`](https://huggingface.co/Qwen/Qwen3-0.6B/tree/c1899de289a04d12100db370d81485cdf75e47ca), Apache-2.0, checked 2026-12-30. Use its [tokenizer.json](https://huggingface.co/Qwen/Qwen3-0.6B/resolve/c1899de289a04d12100db370d81485cdf75e47ca/tokenizer.json) in a separate working directory with `tokenizers==0.23.2`. No neural weights, chat template or added special tokens are needed.

```python
import hashlib
import json
from pathlib import Path

from tokenizers import Tokenizer

path = Path("tokenizer.json")
raw = path.read_bytes()
assert hashlib.sha256(raw).hexdigest() == "aeb13307a71acd8fe81861d94ad54ab689df773318809eed3cbe794b4492dae4"
t = Tokenizer.from_file(str(path))
parts = [35946, 99729]  # Deliberately chosen, not the encoding of the whole string.
assert [t.decode([i]) for i in parts] == ["我", "喜欢"]
text = t.decode(parts)
assert text == "我喜欢"
assert t.encode(text, add_special_tokens=False).ids == [109366]
assert t.decode([109366]) == text
rules = json.loads(raw)["model"]["merges"]
assert len(rules) == 151_387
assert rules[109110] == [t.id_to_token(i) for i in parts]
```

Both ID sequences decode to the same text. This example starts from a hand-picked sequence, not from an encoder error. The merge index is zero-based, not a token ID. Finding a whole string in a vocabulary alone does not predict its segmentation.
