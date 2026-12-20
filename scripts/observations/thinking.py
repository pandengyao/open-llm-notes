import torch
from transformers import AutoTokenizer, GenerationConfig, Qwen3Config, Qwen3ForCausalLM


class Probe(Qwen3ForCausalLM):
    # Observe the actual processors, then let generate sample one token.
    def _sample(self, input_ids, *, logits_processor, stopping_criteria, **kwargs):
        stages = {type(p).__name__: p for p in logits_processor}
        assert kwargs['generation_config'].do_sample
        eos = next(c for c in stopping_criteria if type(c).__name__ == 'EosTokenCriteria')
        assert eos.eos_token_id.tolist() == [151645, 151643]
        print(input_ids.shape[1], stages['TemperatureLogitsWarper'].temperature,
              stages['TopPLogitsWarper'].top_p, stages['TopKLogitsWarper'].top_k)
        return super()._sample(input_ids, logits_processor=logits_processor,
                               stopping_criteria=stopping_criteria, **kwargs)


tokenizer = AutoTokenizer.from_pretrained('text', local_files_only=True)
# Tiny random CPU model. Its output has no evidential value and is discarded.
torch.manual_seed(42)
model = Probe(Qwen3Config(vocab_size=151936, hidden_size=8, head_dim=4,
                          intermediate_size=16, num_hidden_layers=1,
                          num_attention_heads=2, num_key_value_heads=1)).eval()
model.generation_config = GenerationConfig.from_pretrained('text', local_files_only=True)
messages = [{'role': 'user', 'content': '我喜欢吃苹果'}]
prefix = [151644, 872, 198, 109366, 99405, 104167, 151645, 198, 151644, 77091, 198]
empty_thought = [151667, 271, 151668, 271]
non_thinking = dict(temperature=0.7, top_p=0.8, top_k=20, min_p=0.0)
for enabled, options in [(True, {}), (False, {}), (False, non_thinking)]:
    prompt = tokenizer.apply_chat_template(
        messages, tokenize=False, add_generation_prompt=True, enable_thinking=enabled
    )
    inputs = tokenizer(prompt, add_special_tokens=False, return_tensors='pt')
    assert inputs.input_ids[0].tolist() == (prefix if enabled else prefix + empty_thought)
    model.generate(**inputs, max_new_tokens=1, **options)
