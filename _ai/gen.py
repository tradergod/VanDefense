"""Batch SDXL generator. usage: gen.py jobs.json [only-prefix ...]
job: {id, p, w, h, seeds:[..], tile:0|1, neg?, steps?, cfg?, raw?}"""
import json, os, sys, time, torch
from diffusers import StableDiffusionXLPipeline, DPMSolverMultistepScheduler
os.chdir(os.path.dirname(os.path.abspath(__file__)))
os.environ["HF_HUB_OFFLINE"] = "1"
jobs = json.load(open(sys.argv[1], encoding="utf8"))
only = sys.argv[2:]
STYLE = "dark gothic fantasy oil painting, thick impasto brush strokes, dramatic chiaroscuro, "
END = ", grim atmosphere, rich color, highly detailed, masterpiece"
NEG = "text, letters, watermark, signature, logo, picture frame, border, blurry, lowres, cartoon, anime, 3d render, photograph, flat, washed out, nudity"
pipe = StableDiffusionXLPipeline.from_pretrained("sdxl", torch_dtype=torch.float16, variant="fp16", use_safetensors=True)
pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True, algorithm_type="dpmsolver++")
pipe.enable_model_cpu_offload()
pipe.vae.enable_tiling()
pipe.set_progress_bar_config(disable=True)

def tiling(on):
    for m in (pipe.unet, pipe.vae):
        for l in m.modules():
            if isinstance(l, torch.nn.Conv2d):
                if not hasattr(l, "_orig"):
                    l._orig = l._conv_forward
                if on and l.padding[0] > 0:
                    px, py = l.padding[1], l.padding[0]
                    def f(inp, w, b, l=l, px=px, py=py, on=on):
                        inp = torch.nn.functional.pad(inp, (px, px, 0, 0), mode="circular")
                        inp = torch.nn.functional.pad(inp, (0, 0, py, py), mode="circular" if on == 2 else "constant")
                        return torch.nn.functional.conv2d(inp, w, b, l.stride, 0, l.dilation, l.groups)
                    l._conv_forward = f
                else:
                    l._conv_forward = l._orig
    if on: pipe.vae.disable_tiling()
    else: pipe.vae.enable_tiling()

os.makedirs("out", exist_ok=True)
cur = 0
for j in jobs:
    if only and not any(j["id"].startswith(o) for o in only): continue
    t = j.get("tile", 0)
    if t != cur: tiling(t); cur = t
    for s in j["seeds"]:
        fn = f"out/{j['id']}_{s}.png"
        if os.path.exists(fn): continue
        t0 = time.time()
        p = j["p"] if j.get("raw") else STYLE + j["p"] + END
        im = pipe(p, negative_prompt=NEG + ", " + j.get("neg", ""), width=j["w"], height=j["h"],
                  num_inference_steps=j.get("steps", 26), guidance_scale=j.get("cfg", 7.0),
                  generator=torch.Generator("cpu").manual_seed(s)).images[0]
        im.save(fn)
        print(fn, round(time.time() - t0, 1), flush=True)
