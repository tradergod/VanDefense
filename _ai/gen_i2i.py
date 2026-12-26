"""랜드마크 그림을 밑그림으로 다시 그리기. jobs: {id,init,str,p,seeds}"""
import json,os,sys,time,torch
os.environ["HF_HUB_OFFLINE"]="1"
from PIL import Image
from diffusers import StableDiffusionXLImg2ImgPipeline as P, DPMSolverMultistepScheduler
S="dark gothic fantasy oil painting, thick impasto brush strokes, dramatic chiaroscuro, "; E=", grim atmosphere, rich color, highly detailed, masterpiece"
N="text, watermark, signature, picture frame, blurry, lowres, cartoon, anime, 3d render, photograph, flat, washed out, nudity, car"
pipe=P.from_pretrained("sdxl",torch_dtype=torch.float16,variant="fp16",use_safetensors=True)
pipe.scheduler=DPMSolverMultistepScheduler.from_config(pipe.scheduler.config,use_karras_sigmas=True)
pipe.enable_model_cpu_offload(); pipe.vae.enable_tiling(); pipe.set_progress_bar_config(disable=True)
for j in json.load(open(sys.argv[1],encoding="utf8")):
    im=Image.open(f"out/{j['init']}.png").convert("RGB").resize((1344,768))
    if j.get("crop"): x,y,w=j["crop"]; im=Image.open(f"out/{j['init']}.png").convert("RGB"); im=im.crop((x,y,x+w,y+int(w*768/1344))).resize((1344,768),Image.LANCZOS)
    for s in j["seeds"]:
        f=f"out/{j['id']}_{s}.png"
        if os.path.exists(f): continue
        t=time.time(); pipe(S+j["p"]+E,negative_prompt=N,image=im,strength=j["str"],num_inference_steps=30,guidance_scale=8,generator=torch.Generator("cpu").manual_seed(s)).images[0].save(f); print(f,round(time.time()-t,1),flush=True)
