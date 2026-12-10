---
layout: post
title: "Java 리플렉션(Reflection) - setter 없이 필드에 값을 넣는 원리"
categories: [java]
subcategory: internals
tags: [java, reflection, jackson, spring, jpa]
---

> "Spring이나 Jackson 같은 Java 기반 프레임워크·라이브러리는 `set` 메서드가 없어도 `private` 필드에 값을 넣을 수 있다. 그 원리인 리플렉션을 정리해보자.

[도메인 주도 개발 시작하기 1장]({% post_url software/2026-11-26-domain-driven-design-chapter1 %})에서 "프레임워크가 필드에 직접 값을 할당하는 기능을 제공한다면 `set` 메서드 대신 그 기능을 활용하자"라는 내용이 나온다. 이 기능이 어떻게 가능한지 알아보자.

## 리플렉션이란

리플렉션은 **프로그램이 실행 중에 자기 자신(클래스, 필드, 메서드, 생성자, 애노테이션)의 구조를 들여다보고 조작하는 기능**이다.

보통 코드는 컴파일할 때 타입을 정확히 알고 작성한다.

```java
OrderRequest req = new OrderRequest();   // 컴파일 시점에 타입과 메서드가 확정됨
req.getQuantity();
```

리플렉션은 반대로 **실행 중에 이름(문자열)으로 찾아서** 쓴다. Jackson은 사용자가 어떤 DTO를 만들지 미리 알 수 없다. 그래서 실행 중에 "이 클래스에 필드가 뭐가 있지?"를 조사하고 값을 넣어야 하고, 이때 리플렉션이 필요하다.

### 어떻게 가능한가

JVM이 클래스를 로드하면 그 클래스의 설계도 정보(필드, 메서드, 생성자, 애노테이션)가 `Class<?>` 객체로 메모리에 올라간다. 리플렉션은 이 객체를 통해 설계도에 접근한다. `Class` 객체를 얻는 방법은 세 가지다.

```java
// 타입을 알 때
Class<?> c1 = OrderRequest.class;                       
// 객체가 있을 때
Class<?> c2 = req.getClass();
// 문자열 이름만 알 때
Class<?> c3 = Class.forName("com.example.OrderRequest"); 
```

### 주요 API

| 대상 | 클래스 | 대표 메서드 |
|---|---|---|
| 필드 | `Field` | `get(obj)`, `set(obj, value)` |
| 메서드 | `Method` | `invoke(obj, args...)` |
| 생성자 | `Constructor` | `newInstance(args...)` |
| 애노테이션 | `AnnotatedElement` | `getAnnotation()`, `isAnnotationPresent()` |

`getFields()`는 상속받은 것을 포함한 **public**만 가져온다. `getDeclaredFields()`는 접근 제어자와 무관하게 **그 클래스에 선언된 모든 필드**를 가져오고, 상속받은 필드는 제외한다. `private` 필드를 다룰 때는 `getDeclared...` 계열을 쓴다.

## 예제

### 구조 들여다보기

```java
for (Field f : OrderRequest.class.getDeclaredFields()) {
    System.out.println(f.getType().getSimpleName() + " " + f.getName());
}
// String productId
// int quantity
```

### 문자열로 메서드 호출

```java
Class<?> clazz = Class.forName("java.lang.String");
Method m = clazz.getMethod("toUpperCase");
Object result = m.invoke("hello");     // "HELLO"
```

### 애노테이션 읽기 (프레임워크가 일하는 방식)

`@NotBlank`, `@Autowired`, `@Id` 같은 애노테이션은 그 자체로는 아무 동작도 하지 않는다. 프레임워크가 리플렉션으로 애노테이션을 읽고 그에 맞는 일을 한다. 아주 작은 검증기를 직접 만들면 다음과 같다.

```java
@Retention(RetentionPolicy.RUNTIME)   // 이게 없으면 실행 중에 애노테이션이 안 보임
@Target(ElementType.FIELD)
@interface NotBlank {}

class JoinRequest {
    @NotBlank private String name;
    @NotBlank private String email;

    JoinRequest(String name, String email) { this.name = name; this.email = email; }
}

static void validate(Object obj) throws IllegalAccessException {
    for (Field f : obj.getClass().getDeclaredFields()) {
        if (f.isAnnotationPresent(NotBlank.class)) {
            f.setAccessible(true);
            Object value = f.get(obj);
            if (value == null || value.toString().isBlank()) {
                throw new IllegalArgumentException(f.getName() + " must not be blank");
            }
        }
    }
}

validate(new JoinRequest("홍길동", ""));  // IllegalArgumentException: email must not be blank
```

Bean Validation(`@Valid`)도 같은 구조다. 필드를 순회하면서 애노테이션을 찾고 규칙을 적용한다.

## setter 없이 필드에 값 넣기

접근 제어자(`private`)는 일반 코드가 필드를 건드리지 못하게 하는 규칙일 뿐이고, 리플렉션 API는 `setAccessible(true)`로 이 검사를 풀 수 있다. 그래서 프레임워크는 `set` 메서드가 없어도 `private` 필드에 값을 직접 넣을 수 있다.

### 원리

```java
public class OrderRequest {
    private String productId;
    private int quantity;

    private OrderRequest() {}               // 외부에서 new 불가
    public String getProductId() { return productId; }
    public int getQuantity() { return quantity; }
    // set 메서드 없음
}
```

```java
// 프레임워크가 내부적으로 하는 일을 흉내 낸 코드
Constructor<OrderRequest> ctor = OrderRequest.class.getDeclaredConstructor();
ctor.setAccessible(true);
OrderRequest req = ctor.newInstance();            // private 생성자로 객체 생성

Field f = OrderRequest.class.getDeclaredField("quantity");
f.setAccessible(true);                            // private 접근 검사 해제
f.set(req, 3);                                    // 필드에 직접 값 대입

System.out.println(req.getQuantity());            // 3
```

Jackson이나 Spring도 같은 방식이다. 요청 데이터를 읽고, 객체를 만들고, 필드를 찾아서 값을 넣는다.

### Spring Boot에서 실제로 동작하는 예

#### JSON 요청 (`@RequestBody`, Jackson)

```java
public class ChangeShippingRequest {
    private String receiverName;
    private String address;

    protected ChangeShippingRequest() {}          // Jackson이 리플렉션으로 호출

    public String getReceiverName() { return receiverName; }
    public String getAddress() { return address; }
}

@PostMapping("/shipping")
public void change(@RequestBody ChangeShippingRequest req) {
    // {"receiverName":"홍길동","address":"서울"} → 필드가 채워져 있음
}
```

Jackson은 `getter`가 보이는 프로퍼티에 `setter`가 없으면 같은 이름의 `private` 필드를 쓰도록 기본 설정되어 있다(`INFER_PROPERTY_MUTATORS`). `getter`도 없다면 필드에 `@JsonProperty`를 붙이면 된다.

#### 폼/쿼리 파라미터 (`@ModelAttribute`, Spring MVC)

```java
@InitBinder
public void initBinder(WebDataBinder binder) {
    binder.initDirectFieldAccess();   // setter 대신 필드에 직접 바인딩
}
```

이 설정이 책에서 말하는 "필드에 직접 값을 할당하는 기능"에 가장 가깝다. 최신 Spring은 생성자 파라미터로 바인딩하는 방식도 지원한다.

#### JPA 엔티티

`@Id`를 필드에 붙이면 Hibernate가 필드 접근 방식을 쓴다. 그래서 `Order` 같은 엔티티에 `setter`가 없어도 DB 값을 채워 넣을 수 있다.

### 주의할 점

리플렉션으로 필드를 채우면 생성자를 거치지 않으므로 생성자 안의 검증 코드가 실행되지 않는다. 그래서 DTO는 `@Valid`, `@NotNull` 같은 Bean Validation으로 검증하는 것이 일반적이다. JPA 엔티티도 DB에서 읽어올 때는 생성자 검증을 거치지 않는다.

또한 필드 주입 방식은 외부에 setter가 없을 뿐 필드가 `final`은 아니다. 진짜 불변으로 만들려면 생성자 바인딩이나 [record]({% post_url java/2026-12-09-java-record %})를 쓰는 편이 좋다.

## 어디에 쓰이나

- **Spring DI**: `@Autowired`, `@Component`가 붙은 클래스를 찾아서 객체를 만들고 필드나 생성자에 주입한다.
- **Jackson**: JSON ↔ 객체 변환을 한다.
- **JPA/Hibernate**: DB 컬럼 값을 엔티티 필드에 채운다.
- **JUnit, Mockito**: `@Test` 메서드를 찾아 실행하고, private 필드에 목 객체를 주입한다.

## 장단점

- 장점: 프레임워크가 사용자 코드를 미리 알지 못해도 동작하게 만들 수 있다.
- 타입 안정성이 없다. 필드 이름을 문자열로 쓰므로 오타가 있어도 컴파일은 되고 실행할 때 `NoSuchFieldException`이 난다. IDE의 이름 변경 리팩터링도 문자열은 따라오지 못한다.
- 캡슐화를 깨뜨린다. `setAccessible(true)`로 private 접근을 우회한다. 그래서 일반 애플리케이션 코드에서 직접 쓸 일은 거의 없고, 프레임워크가 쓰는 도구라고 생각하면 된다.
- 일반 호출보다 느리다. 그래서 프레임워크는 보통 클래스 구조를 한 번 분석해서 캐시해 둔다.
- Java 9 이후 모듈 시스템 때문에 JDK 내부 클래스(`java.base` 등)에는 `setAccessible`이 막힐 수 있다(`InaccessibleObjectException`). 사용자가 만든 클래스에는 문제가 없다.
