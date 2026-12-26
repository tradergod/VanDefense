"""저메모리 생성기. 한 단계에 모델 하나만 올린다.  gen_low.py jobs.json text|unet|vae [개수]
text: 글 → out_low/emb.pt   unet: 잠재 이미지   vae: PNG 저장.  여유 메모리가 5GB 아래면 기다린다."""
import ctypes, gc, json, os, sys, time, torch
os.chdir(os.path.dirname(os.path.abspath(__file__))); os.environ["HF_HUB_OFFLINE"] = "1"; os.environ["USE_HUB_KERNELS"] = "NO"; os.makedirs("out_low", exist_ok=True)
ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
class MS(ctypes.Structure): _fields_ = [("l", ctypes.c_ulong), ("load", ctypes.c_ulong)] + [(k, ctypes.c_ulonglong) for k in ("tp", "ap", "tc", "ac", "tv", "av", "e")]
def free():
    m = MS(); m.l = ctypes.sizeof(m); ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)); return m.ap / 2**30, m.ac / 2**30
def guard():
    for _ in range(40):
        a, c = free()
        if a > 5 and c > 6: return
        print(f"기다림: 여유 {a:.1f}GB", flush=True); time.sleep(15)
    raise SystemExit("메모리가 부족해 멈춤")
jobs, stage, lim = json.load(open(sys.argv[1], encoding="utf8")), sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 999
NEG = "text, letters, watermark, signature, logo, picture frame, border, blurry, lowres, cartoon, anime, 3d render, photograph, flat, washed out, nudity"
todo = [(j, s) for j in jobs for s in j["seeds"] if not os.path.exists(f"out/{j['id']}_{s}.png")]
guard(); D = dict(torch_dtype=torch.float16, variant="fp16", use_safetensors=True)
with torch.inference_mode():
    if stage == "text":
        from transformers import CLIPTextModel, CLIPTextModelWithProjection, CLIPTokenizer
        E = {}
        def enc(tok, te, P):
            out = {}
            for p in P:
                i = tok(p, padding="max_length", max_length=77, truncation=True, return_tensors="pt").input_ids.cuda(); r = te(i, output_hidden_states=True); out[p] = (r.hidden_states[-2].cpu(), r[0].cpu())
            return out
        P = {j["p"] for j in jobs} | {NEG + ", " + j.get("neg", "") for j in jobs}
        t = CLIPTextModel.from_pretrained("sdxl/text_encoder", device_map={"": 0}, **D); A = enc(CLIPTokenizer.from_pretrained("sdxl/tokenizer"), t, P); del t; gc.collect(); torch.cuda.empty_cache()
        t = CLIPTextModelWithProjection.from_pretrained("sdxl/text_encoder_2", device_map={"": 0}, **D); B = enc(CLIPTokenizer.from_pretrained("sdxl/tokenizer_2"), t, P)
        torch.save({p: (torch.cat([A[p][0], B[p][0]], -1), B[p][1]) for p in P}, "out_low/emb.pt"); print("글", len(P))
    elif stage == "unet":
        from diffusers import StableDiffusionXLPipeline, UNet2DConditionModel, DPMSolverMultistepScheduler
        u = UNet2DConditionModel.from_pretrained("sdxl/unet", device_map={"": 0}, **D); s0 = DPMSolverMultistepScheduler.from_pretrained("sdxl/scheduler", use_karras_sigmas=True, algorithm_type="dpmsolver++")
        pipe = StableDiffusionXLPipeline(vae=None, text_encoder=None, text_encoder_2=None, tokenizer=None, tokenizer_2=None, unet=u, scheduler=s0, add_watermarker=False); pipe.set_progress_bar_config(disable=True); E = torch.load("out_low/emb.pt"); n = 0
        for j, s in todo:
            f = f"out_low/{j['id']}_{s}.pt"
            if os.path.exists(f): continue
            if n >= lim: break
            guard(); t0 = time.time(); a, b = E[j["p"]]; c, d = E[NEG + ", " + j.get("neg", "")]; a, b, c, d = [x.cuda() for x in (a, b, c, d)]
            z = pipe(prompt_embeds=a, pooled_prompt_embeds=b, negative_prompt_embeds=c, negative_pooled_prompt_embeds=d, width=j["w"], height=j["h"], num_inference_steps=j.get("steps", 24), guidance_scale=j.get("cfg", 7.0), generator=torch.Generator("cpu").manual_seed(s), output_type="latent").images
            torch.save(z.cpu(), f + ".tmp"); os.replace(f + ".tmp", f); n += 1; print(f, round(time.time() - t0, 1), "초, 여유 %.1fGB" % free()[0], flush=True); time.sleep(3)
    else:
        from diffusers import AutoencoderKL
        from diffusers.image_processor import VaeImageProcessor
        v = AutoencoderKL.from_pretrained("sdxl/vae", variant="fp16", use_safetensors=True, torch_dtype=torch.float32).cuda(); v.enable_tiling(); ip = VaeImageProcessor(vae_scale_factor=8)
        for j, s in todo:
            f = f"out_low/{j['id']}_{s}.pt"
            if not os.path.exists(f): continue
            o = v.decode(torch.load(f).cuda().float() / v.config.scaling_factor).sample; ip.postprocess(o.cpu())[0].save(f"out/{j['id']}_{s}.png"); print("저장", j["id"], s, flush=True)
