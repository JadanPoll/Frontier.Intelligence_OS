# GitHub Pocket — minimal sketch triggers (v0.4.68)

These are **exact inputs validated through Pocket's actual `blockletTree` and sketch-selection functions**, not a hypothetical diagram taxonomy. Each snippet is the **body of `void sample(){ ... }`**. Assume names, functions, and constants are declared; this is source-pattern documentation, not a standalone compilation suite. Trigger thresholds refer to *specific syntactic relationships*, not all semantically equivalent C/C++ forms. Real source may have multiple competing sketches; source-navigation and reversible Structure mode remain available.

Run `node research/Adaptive.Program.Projections/Sketch.Triggers.test.cjs` from the repository root to catch recognizer drift.

## Consecutive-sequence sketches (14)

### `calls` — Repeated call / argument strip

**Minimum in this tested shape:** 3 ordered operations/branches.

```c
send(1); send(2); send(3);
```

### `literal` — Common literal assignment set

**Minimum in this tested shape:** 4 ordered operations/branches.

```c
a=0; b=0; c=0; d=0;
```

### `bits` — Bit-field construction strip

**Minimum in this tested shape:** 5 ordered operations/branches.

```c
uint8_t v=input & 0x01; if (a) v |= 0x02; if (b) v |= 0x04; if (c) v |= 0x08; out=v;
```

### `decode` — Bit-test decoding strip

**Minimum in this tested shape:** 3 ordered operations/branches.

```c
bool a=(flags & 0x01)!=0; bool b=(flags & 0x02)!=0; bool c=(flags & 0x04)!=0;
```

### `extract` — Masked right-shift extraction offsets

**Minimum in this tested shape:** 3 ordered operations/branches.

```c
out.a=v & MASK; out.b=(v >> 5) & MASK; out.c=(v >> 10) & MASK;
```

### `pack` — OR/left-shift packing offsets

**Minimum in this tested shape:** 1 assignment with two OR terms.

```c
value=lo | (hi << 8);
```

### `convergence` — Ordered candidate-replacement table

**Minimum in this tested shape:** 4 ordered operations/branches.

```c
int best=seed; if (x < best) best=x; if (y < best) best=y; if (z < best) best=z; return best;
```

### `aligned` — Aligned numeric sibling variants

**Minimum in this tested shape:** 3 ordered operations/branches.

```c
if (ch == 0) { a0=0; b0=0; c0=0; d0=0; } if (ch == 1) { a1=1; b1=1; c1=1; d1=1; } if (ch == 2) { a2=2; b2=2; c2=2; d2=2; }
```

### `split` — Direct/shifted destination pairs

**Minimum in this tested shape:** 3 ordered operations/branches.

```c
low0=addr0; high0=addr0 >> 16; low1=addr1; high1=addr1 >> 16; low2=addr2; high2=addr2 >> 16;
```

### `producer` — Repeated expression-to-call pairs

**Minimum in this tested shape:** 3 ordered operations/branches.

```c
tmp=foo0; push(tmp,0); tmp=foo1; push(tmp,1); tmp=foo2; push(tmp,2);
```

### `masks` — Feature-mask member set

**Minimum in this tested shape:** 3 ordered operations/branches.

```c
features &= ~FLAG_A; features &= ~FLAG_B; features &= ~FLAG_C;
```

### `transform` — Unary transformation mapping

**Minimum in this tested shape:** 3 ordered operations/branches.

```c
out.a=convert(in.a); out.b=convert(in.b); out.c=convert(in.c);
```

### `reads` — Repeated-call destination inventory

**Minimum in this tested shape:** 3 ordered operations/branches.

```c
a=read(); b=read(); c=read();
```

### `exits` — Ordered guarded-exit table

**Minimum in this tested shape:** 3 ordered operations/branches.

```c
if (!ready) return 0; if (!valid) return 1; if (!found) return 2;
```

## Guarded-write strip (1)

### `guard` — Shared-target guarded-write strips

**Minimum in this tested shape:** 2 ordered operations/branches.

```c
if (a) x=1; if (b) x=2;
```

## Switch/case projections (7)

### `assignment` — Case-by-field assignment matrix

**Minimum in this tested shape:** 3 case/group elements.

```c
switch(mode){case 0: a=1; b=2; break; case 1: a=3; b=4; break; case 2: a=5; b=6; break;}
```

### `priority` — Case-by-first-matching-guard matrix

**Minimum in this tested shape:** 3 case/group elements.

```c
switch(mode){case 0: if (p) x=1; else x=2; break; case 1: if (p) x=3; else x=4; break; case 2: if (p) x=5; else x=6; break;}
```

### `matrix` — Case-by-independent-guard matrix

**Minimum in this tested shape:** 2 case/group elements.

```c
switch(mode){case 0: if (a) flags |= 1; if (b) flags |= 2; break; case 1: if (a) flags |= 3; if (b) flags |= 4; break;}
```

### `transfer` — Banked source-to-destination matrix

**Minimum in this tested shape:** 3 case/group elements.

```c
switch(mode){case 0: reg[0]=bank[0]; reg[1]=bank[1]; break; case 1: reg[0]=bank[0]; reg[1]=bank[1]; break; case 2: reg[0]=bank[0]; reg[1]=bank[1]; break;}
```

### `stateWrites` — Explicit state-update inventory

**Minimum in this tested shape:** 3 case/group elements.

```c
switch(state){case 0: state=1; break; case 1: state=2; break; case 2: state=3; break;}
```

### `switchTable` — Case-to-single-assignment mapping

**Minimum in this tested shape:** 2 case/group elements.

```c
switch(mode){case 0: out=7; break; case 1: out=8; break;}
```

### `caseInventory` — Large dispatch-case directory

**Minimum in this tested shape:** 12 case/group elements.

```c
switch(op){case 0: fire0(); break; case 1: fire1(); break; case 2: fire2(); break; case 3: fire3(); break; case 4: fire4(); break; case 5: fire5(); break; case 6: fire6(); break; case 7: fire7(); break; case 8: fire8(); break; case 9: fire9(); break; case 10: fire10(); break; case 11: fire11(); break;}
```

## Conservative rejection examples

The JSON fixtures also check calls below threshold, mixed mask sources, incompatible shifts, mixed exit kinds, and preprocessor branches that cannot safely be interpreted as a single statement. See `Sketch.Triggers.json` and its test runner. In v0.4.68, `if (...)` followed by a compile-time choice parses **only if every choice arm contributes exactly one statement**; other cases remain explicit parser errors.
