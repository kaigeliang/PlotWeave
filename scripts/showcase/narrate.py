"""Produce local Mandarin narration and a timed transcript for the TideLab story."""
import json
import os
import sys
from pathlib import Path
import hashlib
import sherpa_onnx as so
import soundfile as sf
import numpy as np

out = Path("dist/walk/narration")
out.mkdir(parents=True, exist_ok=True)
model = Path(sys.argv[1]).resolve()
kokoro = so.OfflineTtsKokoroModelConfig(model=str(model/'model.onnx'),
    voices=str(model/'voices.bin'), tokens=str(model/'tokens.txt'),
    lexicon=','.join(str(model/k) for k in ('lexicon-us-en.txt', 'lexicon-zh.txt')))
cfg = so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=kokoro, num_threads=3, debug=False))
assert cfg.validate()
engine = so.OfflineTts(cfg)
lines = json.loads(Path(__file__).with_name('story.json').read_text())
sr, fps = 24000, 25
timing, audio, subs = [], [], []
sid, speed = 15, 1.18

def stamp(frame):
    milliseconds = frame * 1000 // fps
    return f'{milliseconds//3600000:02}:{milliseconds//60000%60:02}:{milliseconds//1000%60:02},{milliseconds%1000:03}'

def compact(samples):
    # Remove excessive pauses between clauses, keeping ordinary breathing room.
    step=sr//100
    blocks=np.abs(samples[:len(samples)//step*step].reshape((-1,step))).max(axis=1)
    speech=np.nonzero(blocks>.007)[0]
    assert len(speech)>40
    start=max(0, speech[0]-5)
    last=speech[-1]+9
    keep=np.zeros(len(blocks),dtype=bool)
    keep[start:last]=True
    for a,b in zip(speech,speech[1:]):
        if b-a>37:keep[a+18:b-13]=False
    clip=samples[:len(keep)*step][np.repeat(keep,step)]
    return clip*(.82/max(.1,max(abs(clip))))

start=0
for i,(scene,words,caption) in enumerate(lines):
    key=hashlib.sha256(f'{sid}/{speed}/{words}'.encode()).hexdigest()[:12]
    wav=out/f'{scene}-{key}.wav'
    if wav.exists():
        samples,rate=sf.read(wav,dtype='float32')
        assert rate==sr
    else:
        generated=engine.generate(words,sid=sid,speed=speed)
        assert generated.sample_rate==sr
        samples=compact(np.array(generated.samples,dtype='float32'))
        sf.write(wav,samples,sr)
    pad_seconds=.65 if scene not in ('report','outro') else 1.3
    frames=int(np.ceil((len(samples)/sr+pad_seconds)*fps))
    clip=np.zeros(frames*(sr//fps),dtype='float32')
    offset=int(.18*sr)
    clip[offset:offset+len(samples)]=samples
    audio.append(clip)
    timing.append([scene,frames,caption])
    subs.append(f'{i+1}\n{stamp(start)} --> {stamp(start+frames-2)}\n{caption}\n')
    print(scene,frames/fps,flush=True)
    start+=frames
sf.write(out/'story.wav',np.concatenate(audio),sr)
(out/'timing.json').write_text(json.dumps(timing,ensure_ascii=False,indent=2)+'\n')
Path('dist/PlotWeave-demo.zh.srt').write_text('\n'.join(subs))
print('seconds',start/fps)
