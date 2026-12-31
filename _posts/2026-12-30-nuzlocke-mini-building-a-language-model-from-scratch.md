---
layout: post
title: "nuzlocke-mini: Building a Language Model From Scratch"
date: 2026-12-30 21:00:00 +0100
categories: ai machine-learning
excerpt: "A 4.3 million parameter language model that knows Pokémon, trained from zero in 80 minutes on two CPU cores. How it is built, what it scores, and where it breaks."
---

I run a lot of local models, but always ones that somebody else trained. So I wanted to know: can I make my own? Together with Claude I built **nuzlocke-mini**, a small language model trained from zero. It answers questions in Dutch about Pokémon from generations 1 to 4: types, weaknesses, stats, evolutions, moves and gym leaders.

It is tiny. It is also right 97.4% of the time on 6,422 test questions, as long as you ask the kind of question it was trained on. This post covers how it works, the numbers, and where it breaks.

| Property | Value |
| --- | --- |
| Parameters | 4,262,144 |
| File size (GGUF, 32-bit) | 17.2 MB |
| Training | 80 minutes on 2 CPU cores |
| Known facts, asked in a new way | 99.7% correct |
| Combinations and names it never saw | 92.6% correct |
| Typical answer time on 2 CPU cores | 9 ms |

### The architecture

The model uses the same building blocks as Llama, only much smaller. It is written in plain PyTorch, and no weights were borrowed from another model.

<figure class="chart">
{% include nuzlocke-mini/architecture.svg %}
<figcaption>Four identical blocks do the work. Each one looks back at earlier tokens, then processes what it found.</figcaption>
</figure>

Three choices matter most:

* **One shared table.** The input and output layers use the same embedding table. That saves about a million parameters, which is a lot at this size.
* **The Llama layout.** Because the shape is standard, the model runs in llama.cpp without any extra code.
* **A 256 token context.** The longest question and answer together are at most 165 tokens, so more would be wasted.

### Teaching it with facts

The training set has 23,139 facts, asked in 82,373 ways. Almost all of it comes from the open [PokeAPI](https://github.com/PokeAPI/pokeapi) tables. The gym leaders and the Nuzlocke rules were added by hand.

Some facts can only be memorised, like the base stats of Lucario. Others can be worked out. For those, the model writes down the steps before the conclusion. This is a real answer, in Dutch:

```
> Is Ice effectief tegen Salamence?

Salamence is Dragon/Flying. Ice doet 2x tegen Dragon en 2x tegen Flying,
samen 4x: super effectief.
```

In English: Salamence is Dragon/Flying, Ice does 2x against each, so 4x together. Writing out the steps gives the model a rule to learn, instead of thousands of separate answers.

To test it fairly, some of the data was held back. For memorised facts, that was one way of asking each question. For the rest, it was about 10% of the facts themselves, so the model had never seen them.

### Training

Training took 10,800 steps of 40 examples each, about 15 million tokens in total. The optimizer is AdamW, with a learning rate that peaks at 0.0015 and then follows a cosine curve down.

<figure class="chart">
{% include nuzlocke-mini/loss.svg %}
<figcaption>Training loss per answer token, on a logarithmic scale. Lower is better.</figcaption>
</figure>

The more interesting picture is the order in which it learned things:

<figure class="chart">
{% include nuzlocke-mini/learning-order.svg %}
<figcaption>Correct answers during training, on 20 test questions per type. A small sample, so read it as a trend.</figcaption>
</figure>

Plain facts went in fast. Attack types against dual types stayed around 40% for a long time, and then jumped from 60% to 95% between step 8,000 and 10,000. Stopping an hour in would have missed it.

### The results

An answer only counts when it matches the correct one exactly.

| Type of question | Correct | Questions | Tested on |
| --- | ---: | ---: | --- |
| Weaknesses, resistances, stats, speed, abilities, evolutions | 100% | 2,958 | new wording |
| Moves, type chart, natures | 100% | 816 | new wording |
| Typing | 98.4% | 493 | new wording |
| Gym leaders | 96.9% | 32 | new wording |
| Rules and small talk | 66.7% | 12 | new wording |
| Out of scope ("I don't know") | 100% | 57 | new names and questions |
| Attack type vs dual type | 98.2% | 604 | new combinations |
| Attack type vs Pokémon | 92.8% | 846 | new combinations |
| Who is faster | 85.9% | 604 | new pairs |

It is quick too. In llama.cpp it generates around 2,400 tokens per second on two CPU cores and uses 68 MB of memory. No graphics card needed.

### Where it breaks

* **It can look up, but not always compare.** In 70 of the 85 wrong "who is faster" answers, both speeds are right and the conclusion is wrong. It will tell you that Chingling has 45, Muk has 50, and so Chingling is faster.
* **It hardly recognises a tie.** Of the 29 pairs with equal speed, it got 23 wrong.
* **Very short questions confuse it.** All 8 typing mistakes came from questions like "Seadra type?".
* **It makes things up outside its training.** I asked how to beat Cynthia, who is not in the data, and it invented a gym leader that does not exist.
* **It has no memory.** Every question stands on its own.

So 97.4% does not mean it understands Pokémon. It means it is very good at one narrow kind of question.

### What is next

First, more ways of asking each question, especially short and messy ones. Then an extra step for comparisons ("50 is more than 45"), with more ties in the data. After that, a bigger version on a GPU, and fine-tuning an existing open model for real conversations.

A model this small will not replace the big ones. But every part of it is small enough to read, change and train again the same evening, and that taught me more than running a finished model ever did.

*Data from PokeAPI. Pokémon and its names are trademarks of Nintendo. This is an unofficial fan project.*
