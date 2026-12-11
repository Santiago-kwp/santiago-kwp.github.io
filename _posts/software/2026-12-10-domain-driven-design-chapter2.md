---
layout: post
title: "도메인 주도 개발 시작하기 - 2장. 아키텍처 개요"
categories: [software]
subcategory: ddd
tags: [domain-driven-design, DDD, software-architecture]
mermaid: true
---

> "도메인 주도 개발 시작하기" 책을 읽으면서 핵심 내용을 정리해보자. 2장, 아키텍처 개요

## 2.2 계층 구조 아키텍처

> 네 영역을 구성할 떄 많이 사용하는 아키텍처가 다음과 같은 계층 구조이다.

> 표현 영역과 응용 영역은 도메인 영역을 사용하고, 도메인 영역은 인프라스트럭처 영역을 사용하므로 계층 구조를 적용하기 적당하다. 도메인의 복잡도에 따라 응용과 도메인을 분리하기도 하고, 한 계층으로 합치기도 하지만 전체적인 아키텍처는 다음의 계층 구조를 따른다.

```mermaid
flowchart TB
    P[표현 영역<br/>Presentation] --> A[응용 영역<br/>Application]
    A --> D[도메인 영역<br/>Domain]
    D --> I[인프라스트럭처 영역<br/>Infrastructure]
    A --> I
```

- 계층 구조는 특성상 상위 계층에서 하위 계층으로의 의존만 하고 하위 계층은 상위 계층으로 의존하지 않는다.

- 응용 영역과 도메인 영역은 DB나 외부 시스템 연동을 위해 인프라스트럭처의 기능을 사용하므로 이런 계층 구조를 사용하는 것은 직관적으로 이해하기 쉽다.
- 하지만, 표현, 응용, 도메인 게층이 상세한 구현 기술을 다루는 인프라스트럭처 계층에 종속된다는 점이다.

> 도메인의 가격 계산 규칙을 예로 들어보자. 다음은 할인 금액을 계산하기 위해 `Drools`라는 룰 엔진을 사용해서 계산 로직을 수행하는 인프라스트럭처 영역의 코드를 만들어 본 것이다. 간단히 설명하면, `evaluate()` 메서드에 값을 주면 별도 파일을 작성한 규칙을 이용해서 연산을 수행하는 코드이다.


```java
public class DroolsRuleEngine {
    private KieContainer kContainer;

    public DroolsRuleEngine() {
        KieService ks = KieService.Factory.get();
        kContainer = ks.getKieClassPathContainer();
    }

    public void evaluate(String sessionName, List<?> facts) {
        KieSession kSession = kContainer.newKieSession(sessionName);
        try {
            facts.forEach(x -> kSession.insert(x));
            kSession.fireAllRules();
        } finally {
            kSession.dispose();
        }
    }
}
```

응용 영역은 가격 계산을 위해 인프라스트럭처 영역의 `DroolsRuleEngine`을 사용한다.

```java
public class CalculateDiscountService {
    private DroolsRuleEngine ruleEngine;

    public CalculateDiscoutService() {
        ruleEngine = new DroolsRuleEngine();
    }

    public Money calculateDiscount(List<OrderLine> orderLines, String customerId) {
        Customer customer = findCustomer(customerId);

        MutableMoney money = new MutableMoney(0);
        List<?> facts = Arrays.asList(customer, money);
        facts.addAll(orderLines);
        ruleEngine.evaluate("discountCalculation", facts);
        return Money.toImmutableMoney();
    }
}
```

- `CaculateDiscountService`가 동작은 하겠지만 이 코드는 두 가지 문제를 가지고 있다.
1. 첫 번째 문제는 `CalculateDiscountService`만 테스트하기 어렵다는 것이다. `CalculateDiscountService`를 테스트 하려면 `RuleEngine`이 완벽하게 동작해야 한다. `RuleEngine` 클래스와 관련 설정 파일을 모두 만든 이후에 비로소 `CalculateDiscountService`가 올바르게 동작하는지 확인할 수 있다.
2. 두 번째 문제는 구현 방식을 변경하기 어렵다는 점이다.
- 코드만 보면 `Drools`가 제공하는 타입을 직접 사용하지 않으므로 `CalculateDiscountService`가 `Drools` 자체에 의존하지 않는다고 생각할 수 있다.
- 하지만, `discountCalculation` 문자열은 `Drools`의 세션 이름을 의미한다. 따라서 `Drools`의 세션 이름을 변경하면 `CalculateDiscountService`의 코드도 함께 변경해야 한다.
- `MutableMoney`는 룰 적용 결과값을 보관하기 위해 추가한 타입인데 다른 방식을 사용했다면 필요 없는 타입이다.


---
### 번외
#### ① Drools(드룰즈)란 무엇인가?
> 비즈니스 규칙(예: "VIP 고객이 5만 원 이상 사면 10% 할인, 신규 회원이 특정 상품을 사면 3,000원 할인...")은 수시로 바뀐다. 이런 복잡한 if-else 조건문들을 자바 코드에 넣지 않고, 별도의 규칙 파일(`.drl`)로 분리해서 실행해 주는 '룰 엔진(Rule Engine)' 라이브러리가 바로 `Drools` 다.

#### ② `evaluate(String sessionName, List<?> facts)` 동작 방식
> `evaluate`는 **"규칙 세트(`sessionName`)를 불러와서, 재료들(facts)을 넣고, 규칙대로 계산을 돌려라"** 라는 메서드.

1. **`facts` (규칙을 판단할 재료 데이터)**
   `CalculateDiscountService`에서 `customer`(고객 정보), `orderLines`(주문 상품들), `money`(`MutableMoney`, 계산 결과를 담을 빈 바구니)를 하나의 리스트로 묶어 넘긴다.
2. **`sessionName` (`"discountCalculation"`)**
   Drools 설정 파일에 여러 규칙 묶음들이 정의되어 있을 텐데, 그중 `"discountCalculation"`이라는 이름을 가진 규칙 묶음(세션)을 지정하는 이름.
3. **`facts.forEach(x -> kSession.insert(x));`**
   열어둔 Drools 작업 공간(`kSession`)에 재료들(고객, 주문목록, 빈 바구니)을 집어넣는다.
4. **`kSession.fireAllRules();`**
   작업 공간에 들어온 재료들을 보고, 설정 파일(`.drl`)에 적힌 규칙들을 일제히 실행한다.
   * *(예: 규칙 파일 내부에서 `customer`가 VIP인 것을 확인하고, 빈 바구니였던 `money` 객체의 값을 `5000`으로 변경합니다.)*
5. **`kSession.dispose();`**
   계산이 끝났으니 사용했던 작업 공간 메모리를 정리한다.

#### ③ 그런데 왜 `CalculateDiscountService`가 문제인가?

응용 계층인 `CalculateDiscountService`의 역할은 **"고객과 주문 정보를 받아서 할인 금액을 계산해 반환한다"**는 흐름을 제어하는 것뿐이다. 구체적으로 *'어떤 기술(Drools인지, 일반 자바 코드인지)'*을 써서 계산하는지는 몰라야 정상이다.

하지만 위 코드를 보면 **응용 계층이 인프라스트럭처 기술(Drools)에 강하게 묶여버린 것**을 알 수 있다.

1. **테스트하기가 어렵다 (강한 결합)**
   `CalculateDiscountService`가 생성자에서 `new DroolsRuleEngine()`을 직접 생성해 버린다. 즉, 서비스 로직만 테스트하고 싶어도 무조건 실제 Drools 설정 파일과 엔진이 완벽하게 세팅되어 있어야만 테스트를 돌릴 수 있는 것이다. (가짜 테스트용 객체로 바꿔 끼울 방법이 없다.)
2. **Drools의 흔적이 서비스 코드에 덕지덕지 묻어있다 (구현 변경 어려움)**
   * **`"discountCalculation"`**: Drools 설정 파일에서 쓰는 세션 이름으로, 나중에 Drools 대신 순수 자바 코드나 다른 룰 엔진으로 교체하면 이 문자열은 아무 의미가 없어지므로 서비스 코드까지 뜯어고쳐야 한다.
   * **`MutableMoney`**: Drools는 규칙을 실행하면서 파라미터로 넘긴 객체의 값을 직접 수정하는(Side-effect) 방식으로 결과를 돌려주는 경우가 많다. 원래 돈(`Money`)은 값이 변하지 않는 불변 객체로 다루는 게 좋지만, **Drools의 작동 방식에 맞추기 위해 억지로 값을 바꿀 수 있는 `MutableMoney`를 만들어 넘기고, 끝나고 다시 `toImmutableMoney()`로 변환하는 번거로운 코드**가 서비스 영역에 침투해 버렸다.
---

## 2.3 DIP

> 가격 할인 계산을 하려면 아래 도식과 같이 고객 정보를 구해야 하고, 구한 고객 정보와 주문 정보를 이용해서 룰을 실행해야 한다.

```mermaid
flowchart LR
    subgraph High["고수준 모듈"]
        direction TB
        H0["가격 할인 계산<br/>CalculateDiscountService"]
        H1["고객 정보를 구한다"]
        H2["룰을 이용해서 할인 금액을 구한다"]
        H0 --- H1
        H0 --- H2
    end
    subgraph Low["저수준 모듈"]
        direction TB
        L1["RDBMS에서 JPA로 구한다"]
        L2["Drools로 룰을 적용한다"]
    end
    H1 -->|의존| L1
    H2 -->|의존| L2
```

- 고수준 모듈이 제대로 동작하려면 저수준 모듈을 사용해야 한다.
- 그런데 고수준 모듈이 저수준 모듈을 사용하면 앞서 계층 구조 아키텍처에서 언급했던 두 가지 문제, 즉 구현 변경과 테스트가 어렵다는 문제가 발생한다.
- DIP는 이 문제를 해결하기 위해 저수준 모듈이 고수준 모듈에 의존하도록 바꾼다.
- 저수준 모듈이 고수준 모듈에 의존하도록 하려면 어떻게 해야할까?
- 비밀은 추상화한 인터페이스에 있다.

> CalculateDiscountService 입장에서 봤을 때 룰 적용을 `Drools`로 구현했는지 자바로 구현했는지는 중요하지 않다. '고객 정보와 구매 정보에 룰을 적용해서 할인 금액을 구한다'라는 것만 중요할 뿐이다. 이를 추상화한 인터페이스는 다음과 같다.

```java
public interface RuleDiscounter {
    Money applyRules(Customer customer, List<OrderLine> orderLines);
}
```

이제 `CalculateDiscountService`가 `RuleDiscounter`를 이용하도록 바꿔보자.

```java
public class CalculateDiscountService {

    private RuleDiscounter ruleDiscounter;

    public CalculateDiscountService(RuleDiscounter ruleDiscounter) {
        this.ruleDiscounter = ruleDiscounter;
    }

    public Money calculateDiscount(List<OrderLine> orderLines, String customerId) {
        Customer customer = findCustomer(customerId);
        return ruleDiscounter(customer, orderLines);
    }
}

```

- `CalculateDiscounterService`에는 `Drools`에 의존하는 코드가 없다. 단지 `RuleDiscounter`가 룰을 적용한다는 사실을 알뿐이다. 실제 `RuleDiscounter`의 구현 객체는 생성자를 통해서 전달받는다.
- 룰 적용을 구현한 클래스는 `RuleDiscounter` 인터페이스를 상속받아 구현한다. 

```java
public class DroolsRuleDiscounter implements RuleDiscounter {
    private kieContainer kContainer;

    public DroolsRuleEngine() {
        KieServices ks = KieService.Factory.get();
        kContainer = ks.getKieClassPathContainer();
    }

    @Override
    public Money applyRules(Customer customer, List<OrderLine> orderLines) {
        KieSession kSession = kContainer.newKieSession("discountSession");
        try {
            ...
            kSession.fireAllRules();
        } finally {
            kSession.dispose();
        }
        return money.toImmutableMoney();
    }
}
```

- 이제 `CalculateDiscountService`는 더 이상 구현 기술인 `Drools`에 의존하지 않고 '룰을 이용한 할인 금액 계산'을 추상화한 `RuleDiscounter` 인터페이스에 의존할 뿐이다.
- '룰을 이용한 할인 금액 계산'은 고수준 모듈의 개념이므로 `RuleDiscounter` 인터페이스는 고수준 모듈에 속한다.
- `DroolsRuleDiscounter`는 고수준의 하위 기능인 `RuleDiscounter`를 구현한 것이므로 저수준 모듈에 속한다.
- DIP를 적용하면 아래의 도식과 같이 저수준 모듈이 고수준 모듈에 의존하게 된다.(상속은 의존의 다른 형태)
- 고수준 모듈이 저수준 모듈을 사용하려면 고수준 모듈이 저수준 모듈에 의존해야 하는데, 반대로 저수준 모듈이 고수준 모듈에 의존한다고 해서 이를 DIP(Dependency Inversion Principle), 즉, 의존 역전 원칙 이라고 부른다.

```mermaid
flowchart TB
    subgraph High["고수준 모듈"]
        direction LR
        S["CalculateDiscountService"] -->|사용| R["«interface»<br/>RuleDiscounter"]
    end
    subgraph Low["저수준 모듈"]
        DR["DroolsRuleDiscounter"]
    end
    R <-.-|구현 · 의존| DR
```

DIP 를 적용하면 앞서 얘기한 두 가지 문제인 구현 교체가 어렵다는 것과 테스트가 어려운 문제를 해소할 수 있다.

먼저 구현 기술 교체 문제를 보자
```java
// 사용할 저수준 객체 생성
RuleDiscounter ruleDiscounter = new DroolsRuleDiscounter();

// 생성자 방식으로 주입
CalculateDiscountService disService = new CalculateDiscountService(ruleDiscounter);
```

구현 기술을 변경하더라도 `CalculateDiscountService`를 수정할 필요가 없다. 다음처럼 사용할 저수준 구현 객체를 생성하는 코드만 변경하면 된다.

```java
RuleDiscounter ruleDiscounter = new SimpleRuleDiscounter();

CalculateDiscountService disService = new CalculateDiscountService(ruleDiscounter);
```

테스트에 대해 언급하기 전 Customer를 찾는 기능을 구현하기 위해 고수준 인터페이스인 CustomerRepository를 사용하자.

```java
public class CalculateDiscountService {
    private CustomerRepository customerRepository;
    private RuleDiscounter ruleDiscounter;

    public CalculateDiscountService(
        CustomerRepository customerRepository,
        RuleDiscounter ruleDiscounter) {
            this.customerRepository = customerRepository;
            this.ruleDiscounter = ruleDiscounter;
    }

    public Money calculateDiscount(List<orderLine> orderLines, String customerId) {
        Customer customer = findCustomer(customerId);
        return ruleDiscounter.applyRules(customer, orderLines);
    }

    private Customer findCustomer(String customerId) {
        Customer customer = customerRepository.findById(customerId);
        if (customer == null) throw new NoCustomerException();
        return customer;
    }
    ...
    
}
```

다음은 대역 객체를 사용해서 Customer가 존재하지 않는 경우 예외가 발생하는지 검증하는 테스트 코드의 예시이다.

```java
public class CalculateDiscountServiceTest {

    @Test
    public void noCustomer_thenExceptionShouldBeThrown() {
        // 테스트 목적의 대역 객체
        CustomerRepository stubRepo = mock(CustomerRepository.class);
        when(stubRepo.findById("noCustId")).thenReturn(null);

        RuleDiscounter stubRule = (cust, lines) -> null;

        // 대용 객체를 주입 받아 테스트 진행
        CalculateDiscountService calDisSvc = new CalculateDiscountService(stubRepo, stubRule);

        assertThrows(NoCustomerException.class, () -> calcDisSvc.calculateDiscount(someLines, "noCustId"));

    }
}
```

### 2.3.1 DIP 주의사항
> DIP 를 잘못 생각하면 단순히 인터페이스와 구현 클래스를 분리하는 정도로 받아들일 수 있다. DIP의 핵심은 고수준 모듈이 저수준 모듈에 의존하지 않도록 하기 위함인데 DIP를 적용한 결과 구조만 보고 아래 도식과 같이 저수준 모듈에서 인터페이스를 추출하는 경우가 있다.

```mermaid
flowchart LR
    subgraph Domain["도메인"]
        S["CalculateDiscountService"]
    end
    subgraph Infra["인프라"]
        direction LR
        R["«interface»<br/>RuleEngine"]
        DR["DroolsRuleEngine"]
        DR -.->|구현| R
    end
    S -->|의존| R
```

> 위 도식은 잘못된 구조이다. 이 구조에서 도메인 영역은 구현 기술을 다루는 인프라 스트럭처 영역에 의존하고 있다. 여전히 고수준 모듈이 저수준 모듈에 의존하고 있는 것이다. 

> RuleEngine 인터페이스는 고수준 모듈인 도메인 관점이 아니라 룰 엔진이라는 저수준 모듈 관점에서 도출한 것이다. 

> DIP를 적용할 때 하위 기능을 추상화한 인터페이스는 고수준 모듈 관점에서 도출한다.`CalculateDiscountService` 입장에서 봤을 때 할인 금액을 구하기 위해 룰 엔진을 사용하는지 직접 연산하는지는 중요하지 않다. 단지 규칙에 따라 할인 금액을 계산한다는 것이 중요할 뿐이다. 즉, '할인 금액 계산'을 추상화한 인터페이스는 저수준 모듈이 아닌 고수준 모듈에 위치해야 한다.

```mermaid
flowchart TB
    subgraph Domain["도메인"]
        direction LR
        S["CalculateDiscountService"] -->|사용| R["«interface»<br/>RuleDiscounter"]
    end
    subgraph Infra["인프라"]
        DR["DroolsRuleDiscounter"]
    end
    R <-.-|구현 · 의존| DR
```

### 2.3.2 DIP와 아키텍처

> 인프라스트럭처 영역은 구현 기술을 다루는 저수준 모듈이고, 응용 영역과 도메인 영역은 고수준 모듈이다. 인프라스트럭처 계층이 가장 하단에 위치하는 계층형 구조와 달리 아키텍처에 DIP를 적용하면 아래 도식과 같이 인프라스트럭처 영역이 응용 영역과 도메인 영역에 의존(상속)하는 구조가 된다.

```mermaid
flowchart TB
    P["표현 영역<br/>Presentation"] --> A["응용 영역<br/>Application"]
    A --> D["도메인 영역<br/>Domain"]
    A <-.-|의존·상속| I["인프라스트럭처 영역<br/>Infrastructure"]
    D <-.-|의존·상속| I
```

> 인프라스트럭처에 위치한 클래스가 도메인이나 응용 영역에 정의한 인터페이스를 상속받아 구현하는 구조가 되므로 도메인 영역과 응용 영역에 영향을 주지 않거나 최소화하면서 구현 기술을 변경하는 것이 가능하다. 다음 도식을 보자

```mermaid
flowchart TB
    subgraph App["응용"]
        direction LR
        OS["OrderService"]
        N["«interface»<br/>Notifier"]
    end
    subgraph Domain["도메인"]
        direction LR
        CDS["CalculateDiscountService"]
        OR["«interface»<br/>OrderRepository"]
        RD["«interface»<br/>RuleDiscounter"]
    end
    subgraph Infra["인프라스트럭처"]
        direction LR
        EN["EmailNotifier"]
        MOR["MyBatisOrderRepository"]
        DRD["DroolsRuleDiscounter"]
    end
    OS --> N
    OS --> CDS
    OS --> OR
    CDS --> RD
    N <-.-|구현| EN
    OR <-.-|구현| MOR
    RD <-.-|구현| DRD
```