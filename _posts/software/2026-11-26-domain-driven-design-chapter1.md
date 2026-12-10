---
layout: post
title: "도메인 주도 개발 시작하기 - 1장. 도메인 모델 시작하기"
categories: [software]
subcategory: ddd
tags: [domain-driven-design, DDD, software-architecture]
---

> "도메인 주도 개발 시작하기" 책을 읽으면서 핵심 내용을 정리해보자. 1장, 도메인 모델에 대하여

## 1장 도메인 모델 시작하기

**"Garbage in, Garbage out"**
> 사례: 
> - 클라이언트의 기능 요구사항 : "현재 목록에 있는 전체 설문을 한번에 선택하고 반려하는 기능"
> - 제안한 기능: 1주일이 지난 설문 중에서 승인하지 않은 설문을 자동으로 반려 처리
> - 효과 : 클라이언트 업무 부담 감소

> 전문가나 관련자가 요구한 내용이 항상 올바른 것(정답)은 아니며 때론 **본인들이 실제로 원하는 것을 정확하게 표현하지 못할 때도 있다.** 그래서 개발자는 요구사항을 이해할 때 왜 이런 기능을 요구하는지 또는 실제로 원하는 게 무엇인지 생각하고 **전문가와 대화를 통해 진짜로 원하는 것을 찾아야 한다.**

### 1.4 도메인 모델 패턴

표 - 아키텍처 구성

|영역|설명|
|-|-|
|사용자 인터페이스 또는 표현|사용자의 요청을 처리하고 사용자에게 정보를 보여준다. 여기서 사용자는 소프트웨어를 사용하는 사람뿐만 아니라 외부 시스템일 수도 있다.|
|응용(Application)|사용자가 요청한 기능을 실행한다. 업무 로직을 직접 구현하지 않으며 도메인 계층을 조합해서 기능을 실행한다.|
|도메인|시스템이 제공할 도메인 규칙을 구현한다.|
|인프라스트럭처|데이터베이스나 메시징 시스템과 같은 외부 시스템과의 연동을 처리한다.|

> 도메인 계층은 **도메인의 핵심 규칙을 구현한다.** 주문 도메인의 경우 '출고 전에 배송지를 변경할 수 있다'라는 규칙과 '주문 취소는 배송 전에만 할 수 있다'라는 규칙을 구현한 코드가 도메인 규칙에 위치하게 된다. **이런 도메인 규칙을 객체 지향 기법으로 구현하는 패턴이 도메인 모델 패턴이다.**

```java
public class Order {
    private OrderState state;
    private ShippingInfo shippingInfo;

    public void changeShippingInfo(ShippingInfo newShippingInfo) {
        if (!state.isShippingChangeable()) {
            throw new IllegalStateException("can't change shipping in " + state);
        }
        this.shippingInfo = newShippingInfo;
    }
    ...

}

public enum OrderState {
    PAYMENT_WAITING {
        public boolean isShippingChangeable() {
            return true;
        }
    },
    PREPARING {
        public boolean isShippingChangeable() {
            return true;
        }
    },
    SHIPPED, DELIVERING, DELIVERY_COMPLETED;

    public boolean isShippingChangeable() {
        return false;
    }
}
```

- 실제 배송지 정보를 변경하는 `Order` 클래스의 `changeShippingInfo()` 메서드는 `OrderState`의 `isShippingChangeable()` 메서드를 이용해서 변경 가능한 경우에만 배송지를 변경한다.

- 큰 틀에서 보면 `OrderState`는 `Order`에 속한 데이터이므로 배송지 정보 변경 가능 여부를 판단하는 코드를 `Order`로 이동할 수도 있다. 

```java
public class Order {
    private OrderState state;
    private ShippingInfo shippingInfo;

    public void changeShippingInfo(ShippingInfo newShippingInfo) {
        if (!isShippingChangeable()) {
            throw new IllegalStateException("can't change shipping in " + state);
        }
        this.shippingInfo = newShippingInfo;
    }

    private boolean isShippingChangeable() {
        return state == OrderState.PAYMENT_WAITING || state == OrderState.PREPARING;
    }
    ...
}

public enum OrderState {
    PAYMENT_WAITING, PREPARING, SHIPPED, DELIVERING, DELIVERY_COMPLETED;
}
```

- 배송지 변경이 가능한지를 판단할 규칙이 주문 상태와 다른 정보를 함께 사용한다면 `OrderState`만으로는 배송지 변경 가능 여부를 판단할 수 없으므로 `Order`에 로직을 구현해야 한다!
- 배송지 변경 가능 여부를 판단하는 기능이 `Order`에 있든 `OrderState`에 있든 중요한 점은 **주문과 관련된 중요 업무 규칙을 주문 도메인 모델인 `Order`나 `OrderState`에서 구현한다** 는 점이다. 
- 핵심 규칙을 구현한 코드는 도메인 모델에만 위치하기 때문에 규칙이 바뀌거나 규칙을 확장해야 할 때 다른 코드에 영향을 덜 주고 변경 내역을 모델에 반영할 수 있게 된다.

### 1.5 도메인 모델 도출

```java
public class Order {
    public void changeShipped() { ... }
    public void changeShippingInfo(ShippingInfo newShipping) {...}
    public void cancel() {...}
    public void completePayment() {...}
}

public class OrderLine {
    private Product product;
    private int price;
    private int quantity;
    private int amounts;

    public OrderLine(Product product, int price, int quantity) {
        this.product = product;
        this.price = price;
        this.quantity = quantity;
        this.amounts = calculateAmounts();
    }

    private int calculateAmounts() {
        return price * quantity;
    }
    
    public int getAmounts() {...}
    ...
}
```

여기서 `OrderLine`이란 주문에 포함된 개별 상품 항목(주문서의 한 줄)이라고 이해하자.
다음 요구사항은 `Order`와 `OrderLine`과의 관계를 알려준다.
- 최소 한 종류 이상의 상품을 주문해야 한다.
- 총 주문 금액은 각 상품의 구매 가격 합을 모두 더한 금액이다.

> 한 종류 이상의 상품을 주문할 수 있으므로 `Order`는 최소 한 개 이상의 `OrderLine`을 포함해야 한다. 또한 총 주문 금액은 `OrderLine`에서 구할 수 있다. 두 요구사항은 `Order`에 다음과 같이 반영할 수 있다.

```java
public class Order {
    private List<OrderLine> orderLines;
    private Money totalAmounts;

    public Order(List<OrderLine> orderLines) {
        setOrderLines(orderLines);
    }

    private void setOrderLines(List<OrderLine> orderLines) {
        verifyAtLeastOneOrMoreOrderLines(orderLines);
        this.orderLines = orderLines;
        calculateTotalAmounts();
    }

    private void verifyAtLeastOneOrMoreOrderLines(List<OrderLine> orderLines) {
        if (orderLines == null || orderLines.isEmpty()) {
            throw new IllegalArgumentException("no OrderLine");
        }
    }

    private void calculateTotalAmounts() {
        int sum = orderLines.stream()
                            .mapToInt(x -> x.getAmounts())
                            .sum();
        this.totalAmounts = new Money(sum);
    }
}
```

- '주문할 때 배송지 정보를 반드시 지정해야 한다'라는 내용이 있다.
- 이는 `Order`를 생성할 때 `OrderLine`의 `List` 뿐만 아니라 `ShippingInfo`도 함께 전달해야 함을 의미한다.

```java
public class Order {
    private List<OrderLine> orderLines;
    private ShippingInfo shippingInfo;
    ...

    public Order(List<OrderLine> orderLines, ShippingInfo shippingInfo) {
        setOrderLines(orderLines);
        setShippingInfo(shippingInfo);
    }

    private void setShippingInfo(ShippingInfo shippingInfo) {
        if (shippingInfo == null) {
            throw new IllegalArgumentException("no shipping");
        }
        this.shippingInfo = shippingInfo;
    }
}
```

- 이렇게 함으로써 '배송지 정보 필수'라는 도메인 규칙을 구현한다.
- 도메인을 구현하다 보면 특정 조건이나 상태에 따라 제약이나 규칙이 달리 적용되는 경우가 많다.(진짜 많다...)
- 주문 요구사항에서는 다음 내용이 제약과 규칙에 해당된다.
    - 출고를 하면 배송지 정보를 변경할 수 없다.
    - 출고 전에 주문을 취소할 수 있다.
- 출고 상태에 따라 배송지 정보 변경 기능과 주문 취소 기능은 다른 제약을 갖는다.
- 이 요구사항을 충족하려면 주문은 최소한 출고 상태를 표현할 수 있어야 한다.
- "고객이 결제를 완료하기 전에는 상품을 준비하지 않는다"도 상태와 관련 있다.
- 이 요구사항은 결제 완료 전을 의미하는 상태와 결제 완료 내지 상품 준비 중이라는 상태가 필요함을 알려준다.

```java
public enum OrderState {
    PAYMENT_WAITING, PREPARING, SHIPPED, DELIVERING, DELIVERY_COMPLETED, CANCELED;
}
```

- 배송지 변경이나 주문 취소 기능은 출고 전에만 가능하다는 제약 규칙이 있으므로 이 규칙을 적용하기 위해 `changeShippingInfo()`와 `cancel()`은 `verifyNotYetShipped()` 메서드를 먼저 실행한다.

```java
public class Order {
    private OrderState state;

    public void changeShippingInfo(ShippingInfo newShippingInfo) {
        verifyNotYetShipped();
        setShippingInfo(newShippingInfo);
    }
}
```

### 1.6 엔티티와 밸류

> 도출한 모델은 크게 **엔티티(Entity)와 밸류(Value)로 구분할 수 있다. **
엔티티와 밸류를 제대로 구분해야 도메인을 올바르게 설계하고 구현할 수 있기 때문에 이 둘의 차이를 명확하게 이해하는 것은 도메인을 구현하는 데 있어 중요하다.

#### 1.6.1 엔티티

> 엔티티의 가장 큰 특징은 **식별자를 가진다는 것이다.** 식별자는 엔티티 객체마다 고유해서 각 엔티티는 서로 다른 식별자를 갖는다. 예를 들어 주문 도메인에서는 주문번호를 식별자로 가지는 주문이 엔티티가 된다.

- 엔티티의 식별자는 고유하므로 두 엔티티 객체의 식별자가 같으면 두 엔티티는 같다고 판단할 수 있다.
- 엔티티를 구현한 클래스는 다음과 같이 식별자를 이용해서 `equals()` 메서드와 `hashCode()` 메서드를 구현할 수 있다.

```java
public class Order {
    private String orderNumber;

    @Override
    public boolean equals(Object obj) {
        if (this == obj) return true;
        if (obj == null) return false;
        if (obj.getClass() != Order.class) return false;
        Order other = (Order)obj;
        if (this.orderNumber == null) return false;
        return this.orderNumber.equals(other.orderNumber);
    }

    @Override
    public int hashCode() {
        final int prime = 31;
        int result = 1;
        result = prime * result + ((orderNumber == null) ? 0 : orderNumber.hashCode());
        return result;
    }
}
```

> 여기서 쓰인 `31`과 `result = 1`이 왜 필요한지는 [Java equals()와 hashCode() - 왜 31을 곱할까]({% post_url java/2026-12-09-java-equals-hashcode %})에 따로 정리했다.

#### 1.6.2 엔티티의 식별자 생성
> 엔티티의 식별자를 생성하는 시점은 도메인의 특징과 기술에 따라 달라진다. 흔히 식별자는 다음 한 가지 방식으로 생성한다.

- 특정 규칙에 따라 생성
- UUID나 Nano ID와 같은 고유 식별자 생성기 사용
- 값을 직접 입력
- 일련번호 사용(시퀀스나 DB의 자동 증가 컬럼 사용)

> 자동 증가 컬럼을 제외한 다른 방식은 다음과 같이 식별자를 먼저 만들고 엔티티 객체를 생성할 때 식별자를 전달한다.

```java
// 엔티티를 생성하기 전에 식별자 생성
String orderNumber = orderRepository.generateOrderNumber();

Order order = new Order(orderNumber, ...);
orderRepository.save(order);
```

> 자동 증가 컬럼은 DB 테이블에 데이터를 삽입해야 비로소 값을 알 수 있기 때문에 테이블에 데이터를 추가하기 전에는 식별자를 알 수 없다. 이것은 엔티티 객체를 생성할 때 식별자를 전달할 수 없음을 의미한다.

```java
Article article = new Article(author, title, ...);
articleRepository.save(article); // DB에 저장한 뒤 구한 식별자를 엔티티에 반영
Long saveArticleId = article.getId(); // DB에 저장한 후 식별자 참조 가능
```

---

#### 1.6.3 밸류 타입

`ShippingInfo` 클래스는 받는 사람과 주소에 대한 데이터를 갖고 있다.

```java
public class ShippingInfo {
    private String receiverName;
    private String receiverPhoneNumber;

    private String shippingAddress1;
    private String shippingAddress2;
    private String shippingZipcode;
}
```

밸류 타입은 개념적으로 완전한 하나를 표현할 때 사용한다. 예를 들어 받는 사람을 위한 밸류 타입인 `Receiver`를 다음과 같이 작성할 수 있다.

```java
public class Receiver {
    private String name;
    private String phoneNumber;

    public Receiver(String name, String phoneNumber) {
        this.name = name;
        this.phoneNumber = phoneNumber;
    }

    public String getName() {
        return name;
    }

    public String getPhoneNumber() {
        return phoneNumber;
    }
}
```

마찬가지로 `ShippingInfo`의 주소 관련 데이터도 `Address` 밸류 타입을 사용해서 보다 명확하게 표현할 수 있다.

```java
public class ShippingInfo {
    private Receiver receiver;
    private Address address;
}
```

밸류 타입의 또 다른 장점은 밸류 타입을 위한 기능을 추가할 수 있다는 것이다. 예를 들어 `Money` 타입은 다음과 같이 돈 계산을 위한 기능을 추가할 수 있다.

```java
public class Money {
    private int value;

    public Money add(Money money) {
        return new Money(this.value + money.value);
    }

    public Money multiply(int multiplier) {
        return new Money(this.value * multiplier);
    }
}
```

> Money를 사용하는 코드는 이제 '정수 타입 연산'이 아니라 **'돈 계산'이라는 의미로 코드를 작성할 수 있다.**

> 밸류 객체의 데이터를 변경할 때는 기존 데이터를 변경하기보다는 변경한 데이터를 갖는 새로운 밸류 객체를 생성하는 방식을 선호한다. 예를 들어 앞서 `Money` 클래스의 `add()` 메서드를 보면 `Money`를 새로 생성하고 있다.

```java
public class Money {
    private int value;

    public Money add(Money money) {
        return new Money(this.value + money.value);
    }

    // value를 변경할 수 있는 메서드 없음
}
```

- `Money` 처럼 데이터 변경 기능을 제공하지 않는 타입을 불변(immutable)이라고 표현한다.
- 밸류 타입을 불변으로 구현하는 여러 이유가 있는데 가장 중요한 이유는 안전한 코드를 작성할 수 있다는 데 있다.

#### 1.6.4 엔티티 식별자와 밸류 타입

> 엔티티 식별자의 실제 데이터는 String 과 같은 문자열로 구성된 경우가 많다. 신용카드 번호도 16개의 숫자로 구성된 문자열이며 많은 온라인 서비스에서 회원을 구분할 때 사용하는 이메일 주소도 문자열이다.

> Money가 단순 숫자가 아닌 도메인의 '돈'을 의미하는 것처럼 이런 식별자는 단순한 문자열이 아니라 도메인에서 특별한 의미를 지니는 경우가 많기 때문에 식별자를 위한 밸류 타입을 사용해서 의미가 잘 드러나도록 할 수 있다. 

> 예를 들어 주문번호를 표현하기 위해 Order의 식별자 타입으로 String 대신 OrderNo 밸류 타입을 사용하면 타입을 통해 해당 필드가 주문번호라는 것을 알 수 있다.

```java
public class Order {
    private OrderNo id;
    ...
    public OrderNo getId() {
        return id;
    }
}
```

#### 1.6.5 도메인 모델에 set 메서드 넣지 않기

> get/set 메서드를 습관적으로 추가하지 말자.
특히 `set` 메서드는 도메인의 핵심 개념이나 의도를 코드에서 사라지게 한다. `set` 메서드는 필드값만 변경하고 끝나기 때문에 상태 변경과 관련된 도메인 지식이 코드에서 사라지게 된다.

> set 메서드의 또 다른 문제는 도메인 객체를 생성할 때 온전하지 않은 상태가 될 수 있다. 

```java
Order order = new Order();

// set 메서드로 필요한 모든 값을 전달해야 함
order.setOrderLine(lines);
order.setShippingInfo(shippingInfo);

// 주문자(orderer)를 설정하지 않은 상태에서 주문 완료 처리
order.setState(OrderState.PREPARING);
```

- 주문자 정보를 담고 있는 필드인 `orderer`가 `null` 인 상황에서 `order.setState()` 메서드를 호출해서 상품 준비 중 상태로 바꾼 것이다. 
- 그렇다고 `orderer` 가 정상인지 확인하기 위해 `orderer`가 `null` 인지 검사하는 코드를 `setState()` 메서드에 위치하는 것도 맞지 않다.
- 도메인 객체가 불완전한 상태로 사용되는 것을 막으려면 생성 시점에 필요한 것을 전달해주어야 한다. **즉, 생성자를 통해 필요한 모든 데이터를 받아야 한다.**

```java
Order order = new Order(orderer, lines, shippingInfo, OrderState.PREPARING);
```
- 생성자를 통해 필요한 것을 모두 받으므로 다음처럼 생성자를 호출하는 시점에 필요한 데이터가 올바른지 검사할 수 있다.

```java
public class Order {
    public Order(Orderer orderer, List<OrderLine> orderLines, ShippingInfo shippingInfo, OrderState state) {
        setOrderer(orderer);
        setOrderLines(orderLines);
        ...
    }

    private void setOrderer(Orderer orderer) {
        if (orderer == null) throw new IllegalArgumentException("no orderer");
        this.orderer = orderer;
    }

    private void setOrderLines(List<OrderLine> orderLines) {
        verifyAtLeastOneOrMoreOrderLines(orderLines);
        this.orderLines = orderLines;
        calculateTotalAmounts();
    }

    private void verifyAtLeastOneOrMoreOrderLines(List<OrderLine> orderLines) {
        if (orderLines == null || orderLines.isEmpty()) {
            throw new IllegalArgumentException("no OrderLine");
        }
    }

    private void calculateTotalAmounts() {
        int sum = orderLines.stream().mapToInt(x -> x.getAmounts()).sum();
        this.totalAmounts = new Money(sum);
    }
}
```

- 이 코드의 `set` 메서드는 접근 범위가 `private` 으로 앞서 `set` 메서드와 달리 클래스 내부에서 데이터를 변경할 목적으로 사용된다.
- 불변 밸류 타입을 사용하면 자연스럽게 밸류 타입에는 `set` 메서드를 구현하지 않는다. `set` 메서드를 구현해야 할 특별한 이유가 없다면 불변 타입의 장점을 살릴 수 있도록 밸류 타입은 불변으로 구현한다.

#### Note: DTO의 get/set 메서드

> `DTO`는 프레젠테이션 계층과 도메인 계층이 데이터를 서로 주고받을 때 사용하는 일종의 구조체이다. 오래전에 사용했던 프레임워크는 요청 파라미터나 DB 컬럼의 값을 설정할 때 `set` 메서드를 필요로 했기 때문에 구현 기술을 적용하려면 어쩔 수 없이 `DTO`에 `get/set` 메서드를 구현해야 했다. `DTO`가 도메인 로직을 담고 있지는 않기에 `get/set` 메서드를 제공해도 도메인 객체의 데이터 일관성에 영향을 줄 가능성이 높지 않다.

> 요즘 개발 프레임워크나 개발 도구는 `set` 메서드가 아닌 `private` 필드에 직접 값을 할당할 수 있는 기능을 제공하고 있어 `set` 메서드가 없어도 프레임워크를 이용해서 데이터를 전달 받을 수 있다. 프레임워크가 필드에 직접 값을 할당하는 기능을 제공하고 있다면 `set` 메서드를 만드는 대신 해당 기능을 최대한 활용하자. 이렇게 하면 DTO도 불변 객체가 되어 불변의 장점을 `DTO` 까지 확장할 수 있다.

정리하면, `set` 메서드 없이도 데이터를 받을 수 있는 방법은 두 가지다.

- **필드 직접 주입**: 프레임워크가 리플렉션으로 `private` 필드에 값을 넣는다. → [Java 리플렉션(Reflection) - setter 없이 필드에 값을 넣는 원리]({% post_url java/2026-12-09-java-reflection %})
- **생성자 바인딩 / record**: 프레임워크가 생성자를 호출해 값을 넣으므로 필드를 `final`로 둘 수 있고 생성자 검증도 실행된다. → [Java record 타입 - 불변 데이터 클래스를 한 줄로]({% post_url java/2026-12-09-java-record %})


### 1.7 도메인 용어와 유비쿼터스 언어

> 에릭 에반스는 도메인 주도 설계에서 언어의 중요함을 강조하기 위해 **유비쿼터스 언어(ubiquitous language)** 라는 용어를 사용했다. 전문가, 관계자, 개발자가 도메인과 관련된 공통의 언어를 만들고 이를 대화, 문서, 도메인 모델, 코드, 테스트 등 모든 곳에서 같은 용어를 사용한다. 이렇게 하면 소통 과정에서 발생하는 용어의 모호함을 줄일 수 있고, 개발자는 도메인 코드 사이에서 불필요한 해석 과정을 줄 일 수 있다. 

> 시간이 지날수록 도메인에 대한 이해가 높아지는데 새롭게 이해한 내용을 잘 이해할 수 있는 용어를 찾아내고 이를 다시 공통의 언어로 만들어 다 같이 사용한다. 

> 한국인 개발자의 경우 개발 언어 특성상 알파벳과 숫자를 사용해서 클래스, 필드, 메서드 등의 이름을 작성하게 되는데 이것은 도메인 용어를 영어로 해석하는 별도의 노력이 필요하게 된다.

> 알맞은 영단어를 찾는 것은 쉽지 않은 일이지만 시간을 들여 찾는 노력을 해야 한다. 도메인에 어울리지 않는 단어를 사용하면 코드는 도메인과 점점 멀어지게 된다. 그러니 도메인 용어에 알맞은 단어를 찾는 시간을 아까워하지 말자.