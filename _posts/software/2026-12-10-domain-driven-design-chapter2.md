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
   - **`"discountCalculation"`**: Drools 설정 파일에서 쓰는 세션 이름으로, 나중에 Drools 대신 순수 자바 코드나 다른 룰 엔진으로 교체하면 이 문자열은 아무 의미가 없어지므로 서비스 코드까지 뜯어고쳐야 한다.
   - **`MutableMoney`** : Drools는 규칙을 실행하면서 파라미터로 넘긴 객체의 값을 직접 수정하는(Side-effect) 방식으로 결과를 돌려주는 경우가 많다. 원래 돈(`Money`)은 값이 변하지 않는 불변 객체로 다루는 게 좋지만, 
   **Drools의 작동 방식에 맞추기 위해 억지로 값을 바꿀 수 있는 `MutableMoney`를 만들어 넘기고, 끝나고 다시 `toImmutableMoney()`로 변환하는 번거로운 코드**가 서비스 영역에 침투해 버렸다.
   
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
classDiagram
    namespace 고수준 {
        class CalculateDiscountService
        class RuleDiscounter {
            <<interface>>
        }
    }
    namespace 저수준 {
        class DroolsRuleDiscounter
    }
    CalculateDiscountService --> RuleDiscounter : 사용
    RuleDiscounter <|.. DroolsRuleDiscounter : 구현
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
classDiagram
    namespace 도메인 {
        class CalculateDiscountService
    }
    namespace 인프라 {
        class RuleEngine {
            <<interface>>
        }
        class DroolsRuleEngine
    }
    CalculateDiscountService --> RuleEngine : 의존
    RuleEngine <|.. DroolsRuleEngine : 구현
```

> 위 도식은 잘못된 구조이다. 이 구조에서 도메인 영역은 구현 기술을 다루는 인프라 스트럭처 영역에 의존하고 있다. 여전히 고수준 모듈이 저수준 모듈에 의존하고 있는 것이다. 

> RuleEngine 인터페이스는 고수준 모듈인 도메인 관점이 아니라 룰 엔진이라는 저수준 모듈 관점에서 도출한 것이다. 

> DIP를 적용할 때 하위 기능을 추상화한 인터페이스는 고수준 모듈 관점에서 도출한다.`CalculateDiscountService` 입장에서 봤을 때 할인 금액을 구하기 위해 룰 엔진을 사용하는지 직접 연산하는지는 중요하지 않다. 단지 규칙에 따라 할인 금액을 계산한다는 것이 중요할 뿐이다. 즉, '할인 금액 계산'을 추상화한 인터페이스는 저수준 모듈이 아닌 고수준 모듈에 위치해야 한다.

```mermaid
classDiagram
    namespace 도메인 {
        class CalculateDiscountService
        class RuleDiscounter {
            <<interface>>
        }
    }
    namespace 인프라 {
        class DroolsRuleDiscounter
    }
    CalculateDiscountService --> RuleDiscounter : 사용
    RuleDiscounter <|.. DroolsRuleDiscounter : 구현
```

### 2.3.2 DIP와 아키텍처

> 인프라스트럭처 영역은 구현 기술을 다루는 저수준 모듈이고, 응용 영역과 도메인 영역은 고수준 모듈이다. 인프라스트럭처 계층이 가장 하단에 위치하는 계층형 구조와 달리 아키텍처에 DIP를 적용하면 아래 도식과 같이 인프라스트럭처 영역이 응용 영역과 도메인 영역에 의존(상속)하는 구조가 된다.

```mermaid
flowchart TB
    P["표현 영역<br/>Presentation"] --> A["응용 영역<br/>Application"]
    A --> D["도메인 영역<br/>Domain"]
    D ~~~ I["인프라스트럭처 영역<br/>Infrastructure"]
    I -.->|의존·상속| A
    I -.->|의존·상속| D
```

> 인프라스트럭처에 위치한 클래스가 도메인이나 응용 영역에 정의한 인터페이스를 상속받아 구현하는 구조가 되므로 도메인 영역과 응용 영역에 영향을 주지 않거나 최소화하면서 구현 기술을 변경하는 것이 가능하다. 다음 도식을 보자

```mermaid
classDiagram
    namespace 응용 {
        class OrderService
        class Notifier {
            <<interface>>
        }
    }
    namespace 도메인 {
        class CalculateDiscountService
        class OrderRepository {
            <<interface>>
        }
        class RuleDiscounter {
            <<interface>>
        }
    }
    namespace 인프라스트럭처 {
        class EmailNotifier
        class MyBatisOrderRepository
        class DroolsRuleDiscounter
    }
    OrderService --> Notifier
    OrderService --> CalculateDiscountService
    OrderService --> OrderRepository
    CalculateDiscountService --> RuleDiscounter
    Notifier <|.. EmailNotifier
    OrderRepository <|.. MyBatisOrderRepository
    RuleDiscounter <|.. DroolsRuleDiscounter
```

## 2.4 도메인 영역의 주요 구성요소

[표 - 도메인 영역의 주요 구성요소]

|요소|설명|
|---|---|
|엔티티|고유의 식별자를 갖는 객체로 자신의 라이프 사이클을 갖는다. 주문, 회원, 상품과 같이 도메인의 고유한 개념을 표현한다. 도메인 모델의 데이터를 포함하며 해당 데이터와 관련된 기능을 함께 제공한다.|
|밸류|고유의 식별자를 갖지 않는 객체로 주로 개념적으로 하나인 값을 표현할 때 사용한다. 배송지 주소를 표현하기 위한 주소(Address)나 구매 금액을 위한 금액(Money)와 같은 타입이 밸류 타입이다. 엔티티의 속성으로 사용할 뿐만 아니라 다른 밸류 타입의 속성으로도 사용할 수 있다.|
|애그리거트(Aggregate)|애그리거트는 연관된 엔티티와 밸류 객체를 개념적으로 하나로 묶은 것이다. 예를 들어 주문과 관련된 Order 엔티티, OrderLine 밸류, Orderer 밸류 객체를 '주문' 애그리거트로 묶을 수 있다.|
|리포지토리|도메인 모델의 영속성을 처리한다. 예를 들어 DBMS 테이블에서 엔티티 객체를 로딩하거나 저장하는 기능을 제공한다.|
|도메인 서비스|특정 엔티티에 솏하지 않은 도메인 로직을 제공한다. '할인 금액 계산'은 상품, 쿠폰, 회원 등급, 구매 금액 등 다양한 조건을 이용해서 구현하게 되는데, 이렇게 도메인 로직이 여러 엔티티와 밸류를 필요로 하면 도메인 서비스에서 로직을 구현한다.|

### 2.4.1 엔티티와 밸류

> DB 테이블의 엔티티와 도메인 모델의 엔티티는 동일한 것일까? 
이 두 모델의 가장 큰 차이점은 도메인 모델의 엔티티는 데이터와 함께 도메인 기능을 함께 제공한다는 점이다. 예를 들어 주문을 표현하는 엔티티는 주문과 관련된 데이터뿐만 아니라 배송지 주소 변경을 위한 기능을 함께 제공한다.

```java
public class Order {
    // 주문 도메인 모델의 데이터
    private OrderNo number;
    private Orderer orderer;
    private ShippingInfo shippingInfo;

    // 도메인 모델 엔티티는 도메인 기능도 함께 제공
    public void changeShippingInfo(ShippingInfo newShippingInfo) {
        ...
    }
}
```

- 도메인 모델의 엔티티는 단순히 데이터를 담고 있는 데이터 구조라기보다는 데이터와 함께 기능을 제공하는 객체이다.
- 도메인 관점에서 기능을 구현하고 기능 구현을 캡슐화해서 데이터가 임의로 변경되는 것을 막는다.

> 또 다른 차이점은 도메인 모델의 엔티티는 두 개 이상의 데이터가 개념적으로 하나인 경우 밸류 타입을 이용해서 표현할 수 있다는 것이다. 위 코드에서 주문자를 표현하는 `Orderer`는 밸류 타입으로 다음과 같이 주문자 이름과 이메일 데이터를 포함할 수 있다.


```java
public class Orderer {
    private String name;
    private String email;
}
```

> RDMBS와 같은 관계형 데이터베이스는 밸류 타입을 제대로 표현하기 힘들다. `Order` 객체의 데이터를 저장하기 위한 테이블은 아래 그림과 같이 `Orderer`의 개별 데이터를 저장하거나 오른쪽 그림처럼 별도 테이블로 분리해서 저장해야 한다.

```mermaid
flowchart LR
    subgraph Left["한 테이블에 함께 저장"]
        O1["ORDER<br/>──────────<br/>ORDER_NO (PK)<br/>ORDERER_NAME<br/>ORDERER_EMAIL<br/>..."]
    end
    subgraph Right["별도 테이블로 분리해서 저장"]
        direction LR
        O2["ORDER<br/>──────────<br/>ORDER_NO (PK)<br/>..."]
        OR["ORDERER<br/>──────────<br/>ORDER_NO (PK, FK)<br/>ORDERER_NAME<br/>ORDERER_EMAIL"]
        O2 ---|1 : 1| OR
    end
    Left ~~~ Right
```

> 왼쪽 테이블의 경우 주문자라는 개념이 드러나지 않고 주문자의 개별 데이터만 드러난다. 오른쪽 테이블의 경우 주문자 데이터를 별도 테이블에 저장했지만 이것은 테이블의 엔티티에 가까우며 밸류 타입의 의미가 드러나지는 않는다. 반면 도메인 모델의 `Orderer`는 주문자라는 개념을 잘 반영하므로 도메인을 보다 잘 이해할 수 있도록 돕는다.

> 1장에서 설명한 것처럼 밸류는 불변으로 구현할 것을 권장하며, 이는 엔티티의 밸류 타입 데이터를 변경할 때는 객체 자체를 완전히 교체한다는 것을 의미한다.

### 2.4.2 애그리거트

> 도메인이 커질수록 엔티티와 밸류가 많아지고 모델은 점점 복잡해진다. 도메인 모델이 복잡해지면 개발자가 전체 구조가 아닌 한 개 엔티티와 밸류에만 집중하는 상황이 발생한다. 이때 상위 수준에서 모델을 관리하지 않고 개별 요소에만 초점을 맞추다 보면, 큰 수준에서 모델을 이해하지 못해 큰 틀에서 모델을 관리할 수 없는 상황에 빠질 수 있다.

> 도메인 모델도 개별 객체뿐만 아니라 상위 수준에서 모델을 볼 수 있어야 전체 모델의 관계와 개별 모델읠 이해하는 데 도움이 된다. 도메인 모델에서 전체 구조를 이해하는 데 도움이 되는 것이 바로 애그리거트이다.

> 애그리거트는 관련 객체를 하나로 묶은 군집이다. 애그리거트의 대표적인 예가 주문이다. 주문이라는 도메인은 '주문', '배송지 정보', '주문자', '주문 목록', '총 결제 금액'의 하위 모델로 구성된다. 이 하위 개념을 표현한 모델을 하나로 묶어서 '주문'이라는 상위 개념으로 표현할 수 있다. 

> 애그리거트를 사용해서 관련 객체를 묶어서 객체 군집 단위로 모델을 바라볼 수 있게 된다. 개별 객체 간의 관계가 아닌 애그리거트 간의 관계로 도메인 모델을 이해하고 구현하게 되며, 이를 통해 큰 틀에서 도메인 모델을 관리할 수 있다.

> 애그리거트는 군집에 속한 객체를 관리하는 루트 엔티티를 갖는다. 루트 엔티티는 애그리거트에 속해 있는 엔티티와 밸류 객체를 이용해서 애그리거트가 구현해야 할 기능을 제공한다. 애그리거트를 사용하는 코드는 애그리거트 루트가 제공하는 기능을 실행하고 애그리거트 루트를 통해서 간접적으로 애그리거트 내의 다른 엔티티나 밸류 객체에 접근한다. 이것은 애그리거트의 내부 구현을 숨겨서 애그리거트 단위로 구현을 캡슐화할 수 있도록 돕는다. 

> 애그리거트 루트인 `Order`는 주문 도메인 로직에 맞게 애그리거트의 상태를 관리한다. 예를 들어 `Order`의 배송지 정보 변경 기능은 배송지를 변경할 수 있는지 확인한 뒤에 배송지 정보를 변경한다.

```java
public class Order {

    ...
    public void changeShppingInfo(ShippingInfo newShippingInfo) {
        checkShippingInfoChangeable(); // 배송지 변경 가능 여부 확인
        this.shippingInfo = newShippingInfo;
    }

    public void checkShppingInfoChangeable() {
        // 배송지 정보를 변경할 수 있는지 여부를 확인하는 도메인 규칙 구현
    }
}
```

- 주문 애그리거트는 `Order`를 통하지 않고 ShippingInfo를 변경할 수 있는 방법을 제공하지 않는다.
- 즉, 배송지를 변경하려면 루트 엔티티인 `Order`를 사용해야 하므로 배송지 정보를 변경할 때에는 `Order`가 구현한 도메인 로직을 항상 따르게 된다.
- 애그리거트를 구현할 때는 고려할 것이 많다. 어떻게 구성했느냐에 따라 구현이 복잡해지기도 하고, 트랜잭션 범위가 달라지기도 한다. 
- 또한 선택한 구현 기술에 따라 애그리거트 구현에 제약이 생기기도 한다.

### 2.4.3 리포지토리

> 도메인 객체를 지속적으로 사용하려면 RDBMS, NoSQL, 로컬 파일과 같은 물리적인 저장소에 도메인 객체를 보관해야 한다. 이를 위한 도메인 모델이 리포지토리(Repository)이다. 엔티티나 밸류가 요구사항에서 도출되는 도메인 모델이라면 리포지토리는 구현을 위한 도메인 모델이다.

> 리포지토리는 애그리거트 단위로 도메인 객체를 저장하고 조회하는 기능을 정의한다. 예를 들어 주문 애그리거트를 위한 리포지토리는 다음과 같이 정의할 수 있다.

```java
public interface OrderRepository {
    Order findByNumber(OrderNumber number);
    void save(Order order);
    void delete(Order order);
}
```

> OrderRepository의 메서드를 보면 대상을 찾고 저장하는 단위가 애그리거트 루트인 Order인 것을 알 수 있다. Order는 애그리거트에 속한 모든 객체를 포함하고 있으므로 결과적으로 애그리거트 단위로 저장하고 조회한다.

> 도메인 모델을 사용해야 하는 코드는 리포지토리를 통해서 도메인 객체를 구한 뒤에 도메인 객체의 기능을 실행한다. 예를 들어 주문 취소 기능을 제공하는 응용 서비스는 다음 코드처럼 `OrderRepository`를 이용해서 `Order` 객체를 구하고 해당 기능을 실행한다.

```java
public calss CancelOrderService {
    private OrderRepository orderRepository;

    public void cancel(OrderNumber number) {
        Order order = orderRepository.findByNumber(number);
        if (order == null) throw new NoOrderException(number);
        order.cancel();
    }
}
```

> 도메인 모델 관점에서 `OrderRepository`는 도메인 객체를 영속화하는 데 필요한 기능을 추상화한 것으로 고수준 모듈에 속한다. 기반 기술을 이용해서 `OrderRepository`를 구현한 클래스는 저수준 모듈로 인프라스트럭처 영역에 속한다. 즉 전체 모듈 구조는 다음 그림과 같다.

```mermaid
classDiagram
    namespace 응용 {
        class CancelOrderService
    }
    namespace 도메인 {
        class Order {
            <<Root>>
        }
        class OrderRepository {
            <<interface>>
        }
    }
    namespace 인프라스트럭처 {
        class JpaOrderRepository
    }
    CancelOrderService --> Order : 사용
    CancelOrderService --> OrderRepository : 사용
    OrderRepository --> Order : 조회·저장
    OrderRepository <|.. JpaOrderRepository : 구현
```

> 응용 서비스는 의존 주입과 같은 방식을 사용해서 실제 리포지토리 구현 객체에 접근한다.
응용 서비스와 리포지토리는 밀접한 연관이 있다. 그 이유는 다음과 같다.

- 응용 서비스는 필요한 도메인 객체를 구하거나 저장할 때 리포지토리를 사용한다.
- 응용 서비스는 트랜잭션을 관리하는데, 트랜잭션 처리는 리포지토리 구현 기술의 영향을 받는다.

> 리포지토리를 사용하는 주체가 응용 서비스이기 때문에 리포지토리는 응용 서비스가 필요로 하는 메서드를 제공한다. 다음 두 메서드가 기본이 된다.

- 애그리거트를 저장하는 메소드
- 애그리거트 루트 식별자로 애그리거트를 조회하는 메서드

## 2.7 모듈 구성

> 아키텍처의 각 영역은 별도 패키지에 위치한다. 패키지 구성 규칙에 정답이 존재하는 것은 아니지만 아래 도식과 같이 영역별로 모듈이 위치할 패키지를 구성할 수 있을 것이다. 여기서 com.myshop은 예시로 든 패키지이다.

[영역별로 별도 패키지로 구성한 모듈 구조]
```mermaid
flowchart LR
    subgraph myshop["com.myshop"]
        direction LR
        ui["ui"] --> application["application"] --> domain["domain"]
        domain ~~~ infrastructure["infrastructure"]
        infrastructure -.->|구현| domain
    end
```

> 도메인이 크면 다음과 같이 하위 도메인으로 나누고 각 하위 도메인마다 별도 패키지를 구성한다.

[도메인이 크면 하위 도메인 별로 모듈을 나눈다.]
```mermaid
flowchart TB
    subgraph myshop["com.myshop"]
        subgraph catalog["catalog"]
            direction LR
            c_ui["ui"] --> c_app["application"] --> c_dom["domain"]
            c_dom ~~~ c_inf["infrastructure"]
            c_inf -.-> c_dom
        end
        subgraph order["order"]
            direction LR
            o_ui["ui"] --> o_app["application"] --> o_dom["domain"]
            o_dom ~~~ o_inf["infrastructure"]
            o_inf -.-> o_dom
        end
        subgraph member["member"]
            direction LR
            m_ui["ui"] --> m_app["application"] --> m_dom["domain"]
            m_dom ~~~ m_inf["infrastructure"]
            m_inf -.-> m_dom
        end
    end
    order -->|의존| catalog
    order -->|의존| member
```

> 도메인 모듈은 도메인에 속한 애그리거트를 기준으로 다시 패키지를 구성한다. 예를 들어 카탈로그 하위 도메인이 상품 애그리거트와 카테고리 애그리거트로 구성될 경우 다음 도식과 같이 도메인을 두 개의 하위 패키지로 구성할 수 있다.

[하위 도메인을 하위 패키지로 구성한 모듈 구조]
```mermaid
flowchart LR
    subgraph myshop["com.myshop"]
        subgraph catalog["catalog"]
            direction LR
            ui["ui"] --> application["application"] --> domain
            subgraph domain["domain"]
                direction TB
                product["product"]
                category["category"]
            end
            domain ~~~ infrastructure["infrastructure"]
            infrastructure -.-> domain
        end
    end
```


> 애그리거트, 모델, 리포지터리는 같은 패키지에 위치시킨다. 예를 들어 주문과 관련된 `Order`, OrderLine, Orderer, OrderRepository 등은 com.myshop.order.domain 패키지에 위치시킨다.

도메인이 복잡하면 도메인 모델과 도메인 서비스를 다음과 같이 별도의 패키지에 위치시킬 수도 있다.
- com.myshop.order.domain.order: 애그리거트 위치
- com.myshop.order.domain.service: 도메인 서비스 위치

응용 서비스도 다음과 같이 도메인 별로 패키지를 구분할 수 있다.
- com.myshop.catalog.application.product
- com.myshop.catalog.application.category

--- 

> **핵심 요약:**
> **"작을 때는 '기술적 역할(계층)'로 나누고, 커지면 '비즈니스 주제(도메인)'로 먼저 나눈 뒤 그 안에서 '역할'로 나눈다."**

실제 개발 툴(IntelliJ 등)에서 보이는 **폴더 트리**를 상상하면서 4단계로 따라가 보자.

---

### 1단계: 쇼핑몰이 아주 작을 때 (역할별 정리)
처음 프로젝트가 작을 때는 서랍을 4개만 만든다. (그림 1)

```text
com.myshop
 ├── ui             (컨트롤러 등 화면/API 요청 처리)
 ├── application    (서비스: 흐름 제어)
 ├── domain         (핵심 비즈니스 규칙, 엔티티, 리포지토리 인터페이스)
 └── infrastructure (DB 구현체, 외부 API 연동, 메일 발송 등)
```

* **특징:** 모든 도메인의 컨트롤러는 `ui`에, 모든 엔티티는 `domain`에 모인다.
* **화살표(`infrastructure -.-> domain`)의 의미:** `domain` 폴더에 `OrderRepository`(인터페이스)를 두고, 실제 DB에 저장하는 JPA 구현체는 `infrastructure` 폴더에 둔다는 뜻. 기술(DB)이 바뀌어도 핵심 로직(`domain`)은 안 건드리기 위해서.

---

### 2단계: 쇼핑몰이 커졌을 때 (주제별 정리 -> 그 안에 역할별 정리)
상품(catalog), 주문(order), 회원(member) 기능이 늘어나면, 1단계 구조의 `ui` 폴더 안에 파일이 50개씩 뒤섞여서 찾기 힘들어진다. 그러므로 **폴더 나누는 순서를 뒤집는다.** (그림 2)

```text
com.myshop
 ├── catalog        [상품 영역]
 │    ├── ui
 │    ├── application
 │    ├── domain
 │    └── infrastructure
 ├── order          [주문 영역]  --> catalog, member를 참조해서 주문 처리!
 │    ├── ui
 │    ├── application
 │    ├── domain
 │    └── infrastructure
 └── member         [회원 영역]
      ├── ui
      ├── application
      ├── domain
      └── infrastructure
```

* **왜 이렇게 할까?**
  * 주문 기능을 수정할 때 `order` 폴더 하나만 열면 관련 파일이 다 들어있어 편하다.
  * 나중에 `order` 서비스만 따로 떼어서 마이크로서비스(MSA)로 분리할 때도 `order` 폴더만 뚝 떼어내면 된다.
* **화살표(`order --> catalog`, `order --> member`)의 의미:** 주문을 하려면 상품 정보(`catalog`)와 주문자 정보(`member`)를 조회해야 하므로, 주문 모듈이 카탈로그와 회원 모듈을 참조(의존)한다는 뜻.

---

### 3단계: `domain` 폴더 안에서도 덩어리(애그리거트)별로 나누기
`catalog/domain` 폴더를 열었는데 그 안에 '상품' 관련 코드와 '카테고리' 관련 코드가 뒤섞여 있다면? 그래서 한 번 더 폴더를 나눈다. (그림 3)

```text
com.myshop.catalog
 ├── ui
 ├── application
 ├── domain
 │    ├── product   (상품 관련 덩어리)
 │    └── category  (카테고리 관련 덩어리)
 └── infrastructure
```

#### ⭐ 여기서 중요한 DDD 규칙: "한솥밥 식구는 한 방에!"
일반적인 MVC 패턴에서는 `entity` 폴더, `repository` 폴더를 따로 두곤 합니다. 하지만 DDD에서는 **함께 움직이는 덩어리(애그리거트)와 리포지토리를 같은 패키지**에 둔다.

```text
com.myshop.order.domain
 ├── Order.java            (애그리거트 루트)
 ├── OrderLine.java        (Order에 딸린 엔티티/밸류)
 ├── Orderer.java          (주문자 밸류)
 └── OrderRepository.java  (Order를 저장/조회하는 인터페이스)
```
* **이유:** `OrderRepository`는 오직 `Order` 애그리거트만을 위해 존재하고, `OrderLine`이나 `Orderer`는 `Order` 없이는 의미가 없기 때문이다. 같이 수정되는 코드끼리 한 폴더에 모아두면 응집도가 높아진다.

---

### 4단계: 너무 복잡해졌을 때의 선택적 세분화
**"이래도 파일이 너무 많으면 더 쪼개도 된다"**

1. **도메인 폴더가 너무 클 때:**
   - `com.myshop.order.domain.order` (Order 애그리거트 관련 파일들)
   - `com.myshop.order.domain.service` (여러 애그리거트를 조합하는 도메인 서비스들)
2. **응용 서비스(`application`) 폴더가 너무 클 때:**
   - `com.myshop.catalog.application.product` (상품 관련 유즈케이스/서비스)
   - `com.myshop.catalog.application.category` (카테고리 관련 유즈케이스/서비스)

---

### 💡 한눈에 정리하는 패키지 진화표

| 규모 | 기준 | 폴더 구조 예시 |
| :--- | :--- | :--- |
| **소형** | 계층(역할) 우선 | `myshop` > `ui` / `application` / `domain` / `infrastructure` |
| **중형** | 하위 도메인 우선 | `myshop` > **`order`** > `ui` / `application` / `domain` / `infrastructure` |
| **대형** | 애그리거트 세분화 | `myshop` > `catalog` > `domain` > **`product`** / **`category`** |
| **초대형** | 서비스까지 세분화 | `...domain` > **`order`** / **`service`**, `...application` > **`product`** / **`category`** |

**기억할 팁:** "패키지 구성에 정답은 없다"는 말처럼, 처음부터 4단계처럼 잘게 쪼갤 필요는 없다. **1~2단계로 시작했다가 특정 폴더 안에 클래스가 너무 많아져서 스크롤 압박이 올 때쯤 3, 4단계로 쪼개 나가는 것**이 깔끔한 방법이다.