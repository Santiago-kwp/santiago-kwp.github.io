---
layout: post
title: "Java record 타입 - 불변 데이터 클래스를 한 줄로"
categories: [java]
subcategory: language
tags: [java, record, immutable, dto, value-object]
---

> record는 **불변 데이터를 담는 클래스를 아주 짧게 선언하는 문법**이다. Java 14에서 preview로 나왔고 **Java 16부터 정식 기능**이다.

## 기존 클래스와 비교

일반 클래스로 `ChangeShippingRequest`를 불변으로 만들면 다음과 같다.

```java
public final class ChangeShippingRequest {
    private final String receiverName;
    private final String address;

    public ChangeShippingRequest(String receiverName, String address) {
        this.receiverName = receiverName;
        this.address = address;
    }
    public String getReceiverName() { return receiverName; }
    public String getAddress() { return address; }

    @Override public boolean equals(Object o) { /* 직접 구현 */ }
    @Override public int hashCode() { /* 직접 구현 */ }
    @Override public String toString() { /* 직접 구현 */ }
}
```

record로는 한 줄이다.

```java
public record ChangeShippingRequest(String receiverName, String address) {}
```

괄호 안의 `receiverName`, `address`를 **레코드 컴포넌트**라고 부른다. 컴파일러가 아래를 자동으로 만들어 준다.

- `private final` 필드
- 모든 컴포넌트를 받는 생성자 (canonical 생성자)
- 접근자 메서드. 이름은 `getReceiverName()`이 아니라 **`receiverName()`** 형태다.
- 값 기준의 `equals()`, `hashCode()`, `toString()`

```java
var req = new ChangeShippingRequest("홍길동", "서울");
req.receiverName();                                       // "홍길동"
req.equals(new ChangeShippingRequest("홍길동", "서울"));   // true (값이 같으면 같음)
System.out.println(req);   // ChangeShippingRequest[receiverName=홍길동, address=서울]
```

## 생성자에서 검증하기 (compact constructor)

```java
public record Money(int value) {
    public Money {                       // 파라미터 목록 생략 → compact constructor
        if (value < 0) throw new IllegalArgumentException("음수 불가");
    }                                    // 끝에서 this.value = value 가 자동 실행됨

    public Money add(Money other) {      // 메서드 추가 가능
        return new Money(value + other.value);
    }
}
```

[도메인 주도 개발]({% post_url software/2026-11-26-domain-driven-design-chapter1 %})의 **밸류 타입**(`Money`, `ShippingInfo` 등)을 만들 때 잘 맞는다. 불변이고, 값으로 비교하고, 생성 시점에 검증할 수 있기 때문이다.

## 제약

- 필드를 더 추가할 수 없다. 헤더에 선언한 컴포넌트만 인스턴스 필드가 된다.
- 다른 클래스를 상속할 수 없고(암묵적으로 `final`), 인터페이스 구현은 가능하다.
- `setter`가 없고 필드는 `final`이다. 리플렉션으로도 `record`의 필드 값은 바꿀 수 없다. `setAccessible(true)`를 해도 막힌다.
- **얕은 불변**이다. `List` 같은 가변 객체를 필드로 들고 있으면 그 내용은 바뀔 수 있으므로, 방어적 복사를 해 두는 게 안전하다.

```java
public record OrderRequest(List<String> productIds) {
    public OrderRequest {
        productIds = List.copyOf(productIds);   // 불변 리스트로 복사
    }
}
```

- **JPA 엔티티로는 쓸 수 없다.** 엔티티는 기본 생성자가 필요하고 상태가 바뀌어야 하기 때문이다. DTO, 요청/응답 객체, 밸류 타입 용도로 쓴다.

## 프레임워크는 record에 어떻게 값을 넣을까

[리플렉션]({% post_url java/2026-12-09-java-reflection %})으로 `private` 필드에 값을 넣는 방식은 `setter`가 없어도 동작하지만, 필드가 `final`이 아니고 생성자 검증도 거치지 않는다.

`record`는 다르다. `Jackson`과 `Spring MVC`는 `Class.getRecordComponents()`라는 리플렉션 API로 컴포넌트의 이름과 타입을 알아낸 다음, **canonical 생성자를 호출해 값을 넣는다.**

```java
public record ChangeShippingRequest(String receiverName, String address) {}

@PostMapping("/shipping")
public void change(@RequestBody ChangeShippingRequest req) { ... }
```

- 필드를 직접 건드리지 않으므로 생성자의 검증 코드도 실행된다.
- 필드는 `final`이 되고 `setter`도 필요 없다.
- 컴포넌트 이름을 `record` 자체에서 얻으니 `-parameters` 컴파일 옵션도 필요 없다. (일반 클래스에서 생성자 바인딩을 쓰려면 파라미터 이름을 알아야 해서 이 옵션이 필요한데, Spring Boot의 Gradle/Maven 플러그인은 기본으로 켜 준다.)

즉 **setter 방식 → 필드 직접 주입(리플렉션) → 생성자/record 바인딩** 순으로 갈수록 불변성과 검증이 더 확실해진다. 특별한 이유가 없다면 새 DTO는 `record`로 만드는 것이 좋다(Java 16 이상 기준).
