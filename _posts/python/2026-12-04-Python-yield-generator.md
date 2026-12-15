---
layout: post
title: Python yield 키워드와 제너레이터(generator)
categories: [python]
subcategory: internals
tags: [python, yield, generator, coroutine, PEP]
---

> 제너레이터는 단순히 메모리를 아끼는 반복 도구를 넘어, 실행 상태(Frame)를 힙에 보존함으로써 제어권을 호출자와 주고받는 파이썬 코루틴과 지연 평가 파이프라인의 핵심 엔진이다.

# 파이썬의 yield 키워드와 제너레이터(generator)

## yield 키워드

```python
def return_abc():
    return list("ABC")

for ch in return_abc():
    print(ch)
"""
A
B
C
"""

def yield_abc():
    yield "A"
    yield "B"
    yield "C"

for ch in yield_abc():
    print(ch)
"""
A
B
C
"""
```

- `for` 문으로 순회하는 입장에서 보면 `return`과 `yield`는 큰 차이가 없어 보인다.
- 하지만 함수를 호출한 결과 자체를 출력해 보면 완전히 다른 객체가 반환된다.

```python
print(return_abc())
"""
['A', 'B', 'C']
"""

print(yield_abc())
"""
<generator object yield_abc at 0x...>
"""
```

- 함수 본문에 `yield`가 **한 번이라도** 등장하면 그 함수는 **제너레이터 함수**가 된다. 호출해도 본문이 실행되지 않고, 본문을 실행할 수 있는 제너레이터 객체만 반환된다.

## generator
- 제너레이터는 쉽게 말하면 여러 개의 데이터를 미리 만들어 놓지 않고, 필요할 때마다 즉석에서 하나씩 만들어낼 수 있는 객체이다.

```python
import time

def return_abc():
    alphabets = []
    for ch in "ABC":
        time.sleep(1)
        alphabets.append(ch)
    return alphabets

for ch in return_abc():
    print(ch)

"""
3초가 지나서
A
B
C
가 한번에 나옴
"""

def yield_abc():
    for ch in "ABC":
        time.sleep(1)
        yield ch

for ch in yield_abc():
    print(ch)

"""
1초 후에
A
1초 후에
B
1초 후에
C
"""
```
- 제너레이터를 통해 결과값을 나눠서 얻을 수 있다.
- 메모리 효율 측면에서도 `return`은 모든 결과를 메모리에 올려놔야 하지만, 제너레이터는 현재 값 하나만 올려놓으면 된다.

```python
import sys

print(sys.getsizeof([n for n in range(1_000_000)]))  # 약 8MB (요소 수에 비례)
print(sys.getsizeof((n for n in range(1_000_000))))  # 약 200 bytes (요소 수와 무관)
```

### 무한 데이터 생산

```python
def yield_infinite_abc():
    while True:
        yield "A"
        yield "B"
        yield "C"

for ch in yield_infinite_abc():
    print(ch)

"""
A
B
C
A
...가 계속 출력됨
"""
```

- 무한 제너레이터는 `itertools.islice()`로 필요한 만큼만 잘라 쓰는 것이 일반적이다. (참고로 위 예제는 표준 라이브러리의 `itertools.cycle("ABC")`와 같음)

```python
from itertools import islice

print(list(islice(yield_infinite_abc(), 5)))  # ['A', 'B', 'C', 'A', 'B']
```

### yield from

```python
def yield_abc():
    for ch in ["A", "B", "C"]:
        yield ch

def yield_abc():
    yield from ["A", "B", "C"]

"""
둘 다
A
B
C
출력
"""
```

- 단순히 값을 흘려보내는 용도에서는 두 코드의 결과가 같지만, `yield from`에는 이보다 더 중요한 역할이 있다. (아래 PEP 380 참고).

### 제너레이터 표현식(Generator Expression)

```python
abc = (ch for ch in "ABC")
print(abc)

"""
<generator object <genexpr> at 0x...>
"""

for ch in abc:
    print(ch)
"""
A
B
C
"""
```

- 리스트 컴프리헨션의 `[]`를 `()`로 바꾸면 제너레이터 표현식이 됨. (흔히 "제너레이터 컴프리헨션"이라고도 부르지만 공식 명칭은 **generator expression**)
- 함수 인자로 단독 전달할 때는 괄호를 생략할 수 있다: `sum(n * n for n in range(10))`

## 제너레이터의 역사와 핵심 PEP 계보
> 파이썬이 왜 이런 기능을 설계했는지 PEP를 통해 맥락을 이해해보자.

| PEP | 도입 버전 | 내용 |
|---|---|---|
| PEP 255 (Simple Generators) | 2.2 (2.3 기본) | 제너레이터 최초 도입 |
| PEP 289 (Generator Expressions) | 2.4 | 제너레이터 표현식 |
| PEP 342 (Coroutines via Enhanced Generators) | 2.5 | `yield` 식, `send`/`throw`/`close` |
| PEP 380 (Syntax for Delegating to a Subgenerator) | 3.3 | `yield from`, 제너레이터의 `return 값` |
| PEP 479 (Change StopIteration handling inside generators) | 3.5 (3.7 기본) | `StopIteration` → `RuntimeError` |
| PEP 525 (Asynchronous Generators) | 3.6 | `async def` 안의 `yield` |

- PEP 255: 이터레이터 클래스(`__iter__`, `__next__`)를 매번 직접 구현하는 번거로움을 없애고, 함수의 **실행 상태(로컬 변수, 실행 위치)를 일시 중지(suspend)하고 재개(resume)** 할 수 있게 한다.
- PEP 289: 리스트 컴프리헨션과 달리 메모리에 전체 결과를 올리지 않는 제너레이터 표현식 도입.
- PEP 342: `yield`를 단순 문(Statement)에서 식(Expression)으로 확장. `.send()`, `.throw()`, `.close()` 메서드와 `GeneratorExit` 예외를 추가해 **코루틴(양방향 통신)** 의 기반을 마련했다.
    - 참고: 값(value)을 만들어내면 식(expression), 값을 만들어내지 않고 동작만 수행하면 문(statement)
    - 원래(PEP 255)의 `yield`는 거의 문(statement)처럼 동작함. 단순히 값을 밖으로 내보내고 중단하는 역할뿐이었다.
    - PEP 342에서 `yield`를 식(expression)으로 승격시켰다. (`value = yield x`가 가능해짐)
    ```python
    def coro():
        x = yield 10
        print(x)
    g = coro()
    next(g) # 10
    g.send(100)
    ```
    - PEP 342 이전에는 값을 밖으로 보내면, 다시 받을 수 없어서 사실상 단방향이었다.
    - 이후, 값을 밖으로 보내고, `.send()`로 값을 다시 받아 양방향 통신이 가능해졌다.
    
- PEP 380: `yield from` 도입. (단순 `for`문 축약이 아니라 서브 제너레이터로의 위임) 이를 바탕으로 `asyncio`의 초기 코루틴(`@asyncio.coroutine` + `yield from`)이 만들어졌고, 이후 PEP 492의 `async`/`await`로 발전하였다.
- PEP 479: 제너레이터 내부에서 의도치 않게 전파된 `StopIteration`을 `RuntimeError`로 바꾸어 버그를 방지했다.
- PEP 525: `async for`로 소비하는 비동기 제너레이터 도입하였다.

---

## 내부 동작 원리와 상태 머신 (PEP 255)

> 일반 함수는 호출되면 실행 프레임(Frame)이 생성되었다가 `return`과 동시에 소멸함. 반면 제너레이터는 실행 프레임(지역 변수, 값 스택, 현재 바이트코드 위치 등)을 **제너레이터 객체 안에 보관**하므로, `yield`로 제어권을 넘겨준 뒤에도 프레임이 힙(Heap)에 그대로 살아 있음. 다음 `next()` 호출 시 그 프레임을 다시 실행 스택에 올려 멈췄던 지점부터 재개한다.
> 또한 제너레이터는 이터레이터(Iterator) 프로토콜(`__iter__`, `__next__`)을 내장하고 있다.

- 참고: CPython 3.10 이하에서는 이 프레임이 `PyFrameObject`였고, 3.11부터는 내부 구조체 `_PyInterpreterFrame`이 제너레이터 객체에 직접 내장되는 방식으로 바뀌었다. (`gi_frame` 속성으로 프레임 객체에 접근하는 것은 여전히 가능)

```python
import inspect

def gen_func():
    yield 1
    yield 2

g = gen_func()  # 이 시점에는 함수 내부 코드가 단 한 줄도 실행되지 않는다.
print(iter(g) is g)  # True (제너레이터 자체가 이터레이터)

print(inspect.getgeneratorstate(g))  # GEN_CREATED (생성됨)
next(g)
print(inspect.getgeneratorstate(g))  # GEN_SUSPENDED (일시 정지)
print(g.gi_frame.f_lineno)           # 멈춰 있는 줄 번호 (yield 1 위치)
try:
    next(g)
    next(g)
except StopIteration:
    print(inspect.getgeneratorstate(g))  # GEN_CLOSED (종료됨)
    print(g.gi_frame)                    # None (프레임 해제됨)
```

- 참고로 제너레이터가 실행 중인 상태는 `GEN_RUNNING`

### 같은 동작을 클래스로 만들면

> PEP 255 이전에는 아래처럼 상태(인덱스)를 인스턴스 변수에 직접 저장하는 이터레이터 클래스를 작성해야 했다. 제너레이터는 이 상태 관리를 **프레임 보존으로 자동화한 것이다.**

```python
class ABCIterator:
    def __init__(self):
        self._items = "ABC"
        self._index = 0

    def __iter__(self):
        return self

    def __next__(self):
        if self._index >= len(self._items):
            raise StopIteration
        item = self._items[self._index]
        self._index += 1
        return item

def abc_generator():
    yield from "ABC"

print(list(ABCIterator()) == list(abc_generator()))  # True
```

## 단방향 생산자가 아닌 양방향 코루틴: `send`, `throw`, `close` (PEP 342)

> 제너레이터는 밖으로 값을 내보내기만(`yield`) 하는 게 아니라, 밖에서 안으로 값이나 예외를 주입받을 수도 있다.

```python
def accumulator():
    total = 0
    try:
        while True:
            # value = yield total 형태: total을 밖으로 내보내고, 다음 send 값을 value로 받음
            value = yield total
            if value is not None:
                total += value
    finally:
        print("리소스 정리 중... (close 호출됨)")

acc = accumulator()
print(next(acc))     # 0 (최초 시작은 반드시 next() 또는 acc.send(None)이어야 함)
print(acc.send(10))  # 10
print(acc.send(5))   # 15
acc.close()          # 멈춰 있는 yield 지점에서 GeneratorExit 발생 → finally 블록 실행
```

- `value = yield total`은 **오른쪽(`yield total`)이 먼저 실행되어 멈추고**, 재개될 때 `send()`로 받은 값이 `value`에 대입됨. 즉 한 번의 `send()`는 "값 주입 → 다음 `yield`까지 실행 → 그 값 반환"을 한꺼번에 수행함.
- 시작하지 않은 제너레이터에 `None`이 아닌 값을 `send()`하면 `TypeError: can't send non-None value to a just-started generator`가 발생한다. 아직 값을 받을 `yield` 지점에 도달하지 않았기 때문.
- `next(gen)`은 `gen.send(None)`과 같다.
- `gen.throw(exc)`는 멈춰 있는 `yield` 지점에서 예외를 발생시킨다. 제너레이터가 이를 잡아 처리하고 다시 `yield`하면 그 값이 `throw()`의 반환값이 된다.

```python
def resilient():
    while True:
        try:
            yield "정상"
        except ValueError:
            yield "ValueError 처리 완료"

r = resilient()
print(next(r))                     # 정상
print(r.throw(ValueError("bad")))  # ValueError 처리 완료
print(next(r))                     # 정상
```

예를 들어 작업 워커 코루틴이 있다고 하자.

```python
def worker():
    while True:
        try:
            job = yield
            print(f"작업:{job}")
        except TimeoutError:
            print("타임아웃 복구")
        except ConnectionError:
            print("재접속 수행")

w = worker()
next(w)
w.send("job1") # 작업: job1

# 갑자기 외부에서 통신 오류 발생
w.throw(ConnectionError())  # 재접속 수행
```
즉, 코루틴 내부 상태를 유지한 채 예외 처리 루틴으로 진입시킬 수 있음

하지만 실무에서는 거의 안보이는데 요즘 Python 비동기 코드는 `async`, `await`를 사용한다.
예를 들어 `async def worker(): ...` 의 형태로 사용해서 대부분의 개발자는 `yield`, `send`, `throw`를 직접 다룰 일이 거의 없다. 

### `contextlib.contextmanager`의 원리

> 파이썬에서 `with` 구문을 커스텀할 때 쓰는 `@contextmanager` 데코레이터가 바로 **단일 `yield` 제너레이터 + `try...finally` + `.throw()`** 로 구현되어 있다.

1. `__enter__`에서 `next(gen)`으로 첫 `yield`까지 실행 (Setup)
2. `yield`된 값을 `with ... as 변수`에 전달
3. `__exit__`에서
   - `with` 블록에서 예외가 나면 `gen.throw(예외)`로 제너레이터 내부의 `yield` 지점에 예외를 전달
   - 정상 종료되면 다시 `next(gen)`을 호출해 `yield` 이후 코드(`finally` 블록)를 실행 (Teardown)
   - 이때 제너레이터가 또 `yield`하면 `RuntimeError: generator didn't stop`이 발생함 (그래서 `yield`는 딱 한 번만)

```python
from contextlib import contextmanager

@contextmanager
def opened(path):
    f = open(path)
    try:
        yield f        # with 블록이 실행되는 동안 여기서 멈춤
    finally:
        f.close()      # 정상 종료든 예외든 반드시 실행됨

with opened("data.txt") as f:
    print(f.read())
```

- `try...finally`로 감싸지 않으면 `with` 블록에서 예외가 났을 때 `throw()`로 주입된 예외가 `yield` 지점에서 그대로 전파되어 정리 코드가 실행되지 않는다.

### `yield from` 의 역할 (PEP 380)

> 단순 순회에서는 `yield from`이 `for ch in ...: yield ch`와 같은 결과를 내지만, **PEP 380의 본질은 '서브 제너레이터로의 투명한 위임(delegation)'** 이다.

1. 호출자가 보낸 `.send()`, `.throw()`, `.close()`를 중간 제너레이터가 가로채지 않고 하위 제너레이터로 직접 전달한다. (`for` 루프로 흉내 내려면 이 처리를 모두 직접 구현해야 함)
2. 하위 제너레이터의 `return` 값을 받아낼 수 있음. (제너레이터에서 `return val`을 하면 `StopIteration(val)` 예외가 발생하는데, `yield from`이 이를 자동으로 잡아 `val`을 식의 결과로 돌려줌)

```python
def sub_gen():
    yield "A"
    yield "B"
    return "서브 작업 완료"  # StopIteration("서브 작업 완료") 발생

def main_gen():
    # 단순 for 루프로는 sub_gen의 return 값을 받을 수 없다.
    result = yield from sub_gen()
    print(f"결과 수신: {result}")
    yield "C"

for item in main_gen():
    print(item)

"""
A
B
결과 수신: 서브 작업 완료
C
"""
```

- `send()` 위임 예시: 바깥에서 `main`에 보낸 값이 그대로 `averager`에 도달한다.

```python
def averager():
    total, count = 0, 0
    while True:
        value = yield
        if value is None:
            break
        total += value
        count += 1
    return total / count

def main():
    result = yield from averager()
    print(f"평균: {result}")

m = main()
next(m)          # averager의 첫 yield까지 진행한다.
m.send(10)       # main을 거치지 않고 averager로 바로 전달
m.send(20)
try:
    m.send(None)  # averager 종료 → main이 return 값을 받아 출력 후 종료
except StopIteration:
    pass
"""
평균: 15.0
"""
```

## 활용: 지연 평가 파이프라인

> 제너레이터를 체인처럼 연결하면 각 단계가 값을 하나씩 다음 단계로 넘기는 파이프라인이 됨. 전체 데이터를 한 번도 메모리에 올리지 않으므로 대용량 로그·파일 처리에 적합하다.

```python
def read_lines(path):
    with open(path, encoding="utf-8") as f:
        for line in f:          # 파일 객체 자체도 줄 단위 이터레이터
            yield line.rstrip("\n")

def grep(lines, keyword):
    return (line for line in lines if keyword in line)

def take(lines, n):
    for i, line in enumerate(lines):
        if i >= n:
            return
        yield line

# 수 GB 로그 파일이라도, ERROR 줄 5개를 찾는 순간 읽기를 멈춤
for line in take(grep(read_lines("app.log"), "ERROR"), 5):
    print(line)
```

- 마지막 소비자(`for`)가 값을 요구할 때만 앞 단계들이 한 단계씩 실행된다. (pull 방식).
- `take`가 끝나 파이프라인이 버려지면 `read_lines` 제너레이터도 가비지 컬렉션 시 `close()`되어 `with` 블록이 파일을 닫는다. 다만 정리 시점을 확실히 하려면 명시적으로 `close()`하거나 `contextlib.closing`을 쓰는 편이 안전하다.

## 주의사항

### 1. 일회성 소모(Exhaustion)
> 제너레이터는 한 번 순회하면 고갈(exhaust)되어 빈 상태가 됨. 데이터를 여러 번 순회해야 한다면 리스트로 변환하거나, 제너레이터를 반환하는 팩토리 함수/커스텀 `Iterable` 클래스를 만들어야 한다.

```python
gen = (n * n for n in range(3))
print(list(gen))  # [0, 1, 4]
print(list(gen))  # [] - 에러 없이 조용히 빈 결과

print(sum(gen), max(gen, default=None))  # 0 None  ← 버그를 찾기 어려운 대표 원인
```

- `__iter__`를 제너레이터 함수로 구현한 `Iterable` 클래스는 `for` 문이 돌 때마다 새 제너레이터를 만들어 반환하므로 여러 번 순회할 수 있다.

```python
class Squares:
    def __init__(self, n):
        self.n = n

    def __iter__(self):
        for i in range(self.n):
            yield i * i

sq = Squares(3)
print(list(sq), list(sq))  # [0, 1, 4] [0, 1, 4]
```

### 2. 제너레이터 표현식의 평가 시점 (PEP 289)
> PEP 289 명세에 따르면, 제너레이터 표현식에서 가장 바깥쪽 `for`의 이터러블(iterable)만 생성 시점에 즉시 평가되고, 본문 식과 `if` 조건 등은 소비 시점에 지연 평가(Late Binding)됨.

```python
x = 10
nums = [1, 2, 3]
gen = (n + x for n in nums)

nums = [100, 200]  # 영향 없음 (이미 생성 시점에 기존 리스트가 바인딩됨)
x = 1000           # 영향 있음! (본문 식의 x는 next() 호출 시점에 평가됨)

print(list(gen))   # [1001, 1002, 1003]
```

- 단, `nums`를 **재할당**하는 게 아니라 `nums.append(4)`처럼 **같은 리스트를 변경**하면 그 변경은 반영됨. 생성 시점에 바인딩되는 것은 리스트 객체(정확히는 `iter(nums)`)이지 그 내용의 복사본이 아니기 때문.

### 3. `GeneratorExit` 무시 금지
> 제너레이터가 끝까지 소비되지 않고 가비지 컬렉션되거나, `.close()`가 호출되면 내부의 멈춰 있는 `yield` 지점에서 `GeneratorExit`가 발생한다. `except GeneratorExit:` 블록 안에서(또는 `finally` 안에서) 또 `yield`를 호출하면 **`RuntimeError: generator ignored GeneratorExit`** 가 발생함. 정리 코드는 `yield` 없이 `finally`에 작성하고, `GeneratorExit`를 잡았다면 다시 `raise`하거나 그대로 함수를 끝내야 한다.

```python
def bad():
    try:
        yield 1
    except GeneratorExit:
        yield 2  # 금지!

g = bad()
next(g)
g.close()  # RuntimeError: generator ignored GeneratorExit
```

- `GeneratorExit`는 `Exception`이 아니라 `BaseException`을 상속하므로, `except Exception:`으로는 잡히지 않는다. (일반 예외 처리 코드가 종료 신호를 삼키지 않도록 의도된 설계)

### 4. 의도치 않은 StopIteration 전파 방지 (PEP 479)
> 과거 파이썬에서는 제너레이터 내부에서 `next(empty_iter)`를 호출해 `StopIteration`이 발생하면, 제너레이터가 조용히 정상 종료된 것처럼 묻히는 버그가 흔했다. PEP 479 이후(Python 3.7+ 기본 적용) 제너레이터 내부에서 처리되지 않은 `StopIteration`이 발생하면 **`RuntimeError: generator raised StopIteration`** 으로 변환되어 즉시 버그를 드러낸다.

```python
def first_of_each(*iterables):
    for it in iterables:
        yield next(iter(it))  # 빈 이터러블이면 StopIteration 발생

print(list(first_of_each([1], [], [3])))
# 3.6 이하: [1]  ← 조용히 잘림
# 3.7 이상: RuntimeError: generator raised StopIteration
```

- 제너레이터를 의도적으로 끝내고 싶다면 `raise StopIteration`이 아니라 `return`을 사용해야 한다. 위 코드는 `next(iter(it), None)`처럼 기본값을 주거나 `try/except StopIteration`으로 명시적으로 처리하면 된다.

### 5. 정적 타입 힌팅 (`typing` / `collections.abc`)
> 제너레이터의 정확한 타입 시그니처는 `Generator[YieldType, SendType, ReturnType]` 이다.

- `send`와 `return`을 쓰지 않는 일반적인 읽기 전용 제너레이터라면 `Generator[str, None, None]` 대신 추상화 수준이 높은 `Iterator[str]` 또는 `Iterable[str]`로 반환 타입을 지정하는 것이 Pythonic 하다. (추후 구현을 리스트나 다른 이터레이터로 바꾸더라도 호출부 인터페이스가 깨지지 않기 때문)
  - 단, `Iterable[str]`로 선언하면 호출부에서 `next()`를 직접 호출하는 코드가 타입 검사에 걸리므로, `next()`가 필요하다면 `Iterator[str]`을 사용.
- Python 3.13부터는 `SendType`, `ReturnType`에 기본값 `None`이 적용되어 `Generator[str]`처럼 짧게 쓸 수도 있음.
- 비동기 제너레이터는 `AsyncIterator[T]` / `AsyncGenerator[YieldType, SendType]`을 사용 (비동기 제너레이터는 `return 값`을 지원하지 않아 ReturnType이 없음).

```python
from collections.abc import Iterator, Generator

# 단순 생성기라면 Iterator 권장
def yield_abc() -> Iterator[str]:
    yield from "ABC"

# send/return까지 쓰는 코루틴 형태라면 Generator 명시
def accumulator() -> Generator[int, int, str]:
    total = 0
    while (val := (yield total)) > 0:
        total += val
    return "Done"

acc = accumulator()
next(acc)        # 0
acc.send(10)     # 10
try:
    acc.send(0)  # 0 이하를 보내면 루프 종료
except StopIteration as e:
    print(e.value)  # Done (return 값은 StopIteration.value에 담김)
```

## 정리

| 구분 | 일반 함수 (`return`) | 제너레이터 함수 (`yield`) |
|---|---|---|
| 호출 결과 | 반환값 | 제너레이터 객체 (본문 미실행) |
| 실행 프레임 | `return` 시 소멸 | 제너레이터 객체에 보관, `yield`마다 일시 정지·재개 |
| 메모리 | 전체 결과를 한 번에 보유 | 현재 값 하나만 보유 (지연 평가) |
| 재사용 | 다시 호출하면 됨 | 한 번 소모되면 끝 (새로 생성해야 함) |
| 통신 방향 | 호출자 ← 함수 | 양방향 (`send`, `throw`, `close`) |
