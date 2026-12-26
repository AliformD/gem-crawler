"""Paints enemy portraits from the words in portrait-prompts.json.

    pip install torch diffusers transformers accelerate pillow
    python tools/paint_portraits.py MODEL OUT                 # every enemy without a picture in OUT
    python tools/paint_portraits.py MODEL OUT yeti gnoll      # only these
    python tools/paint_portraits.py MODEL OUT yeti --seed 5   # another try

MODEL is a folder with Z-Image-Turbo (Apache 2.0). Docker Hub has it as
ai/z-image-turbo:safetensors. OUT gets one PNG for each enemy, to look at before
it goes into styles/foes. No graphics card is needed, only about 16 GB of memory.
"""
import argparse
import gc
import json
import time
import zlib
from pathlib import Path

import torch
from diffusers import AutoencoderKL, FlowMatchEulerDiscreteScheduler, ZImagePipeline, ZImageTransformer2DModel
from transformers import AutoModelForCausalLM, AutoTokenizer

WORDS = json.loads((Path(__file__).parent / 'portrait-prompts.json').read_text())


def encode(model, ids):
    """Turns the words into numbers first, so the two big models never share the memory."""
    pipe = ZImagePipeline(
        scheduler=None, vae=None, transformer=None, tokenizer=AutoTokenizer.from_pretrained(model / 'tokenizer'),
        text_encoder=AutoModelForCausalLM.from_pretrained(model / 'text_encoder', dtype=torch.bfloat16))
    texts = [f"{WORDS['opening']} {WORDS['foes'][name]} {WORDS['closing']}" for name in ids]
    with torch.inference_mode():
        return [pipe.encode_prompt(text, device='cpu', do_classifier_free_guidance=False)[0] for text in texts]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('model', type=Path)
    parser.add_argument('out', type=Path)
    parser.add_argument('ids', nargs='*')
    parser.add_argument('--seed', type=int, default=0)
    parser.add_argument('--size', type=int, default=640)
    parser.add_argument('--steps', type=int, default=9)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    ids = args.ids or [name for name in WORDS['foes'] if not (args.out / f'{name}.png').exists()]

    words = encode(args.model, ids)
    gc.collect()
    pipe = ZImagePipeline(
        scheduler=FlowMatchEulerDiscreteScheduler.from_pretrained(args.model / 'scheduler'), tokenizer=None, text_encoder=None,
        vae=AutoencoderKL.from_pretrained(args.model / 'vae', torch_dtype=torch.float32),
        transformer=ZImageTransformer2DModel.from_pretrained(args.model / 'transformer', torch_dtype=torch.bfloat16))
    pipe.set_progress_bar_config(disable=True)
    for name, embedded in zip(ids, words):
        start = time.time()
        luck = torch.Generator().manual_seed(zlib.crc32(name.encode()) + args.seed)
        picture = pipe(prompt_embeds=embedded, height=args.size, width=args.size, num_inference_steps=args.steps,
                       guidance_scale=0, generator=luck).images[0]
        picture.save(args.out / f'{name}.png')
        print(name, round(time.time() - start), 'seconds', flush=True)


if __name__ == '__main__':
    main()
