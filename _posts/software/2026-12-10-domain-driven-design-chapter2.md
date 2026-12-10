---
layout: post
title: "도메인 주도 개발 시작하기 - 2장. 아키텍처 개요"
categories: [software]
subcategory: ddd
tags: [domain-driven-design, DDD, software-architecture]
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
   `CalculateDiscountService`가 생성자에서 `new DroolsRuleEngine()`을 직접 생성해 버립니다. 즉, 서비스 로직만 테스트하고 싶어도 무조건 실제 Drools 설정 파일과 엔진이 완벽하게 세팅되어 있어야만 테스트를 돌릴 수 있다. (가짜 테스트용 객체로 바꿔 끼울 방법이 없습니다.)
2. **Drools의 흔적이 서비스 코드에 덕지덕지 묻어있다 (구현 변경 어려움)**
   * **`"discountCalculation"`**: Drools 설정 파일에서 쓰는 세션 이름입니다. 나중에 Drools 대신 순수 자바 코드나 다른 룰 엔진으로 교체하면 이 문자열은 아무 의미가 없어지므로 서비스 코드까지 뜯어고쳐야 합니다.
   * **`MutableMoney`**: Drools는 규칙을 실행하면서 파라미터로 넘긴 객체의 값을 직접 수정하는(Side-effect) 방식으로 결과를 돌려주는 경우가 많다. 원래 돈(`Money`)은 값이 변하지 않는 불변 객체로 다루는 게 좋지만, **Drools의 작동 방식에 맞추기 위해 억지로 값을 바꿀 수 있는 `MutableMoney`를 만들어 넘기고, 끝나고 다시 `toImmutableMoney()`로 변환하는 번거로운 코드**가 서비스 영역에 침투해 버림.
---

## 2.3 DIP