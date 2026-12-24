---
layout: post
title: "리눅스 프로세스 정보 확인하기"
categories: [linux]
subcategory: system
tags: [linux, process, kernel]
---

> 리눅스에서 확인할 수 있는 프로세스 정보들을 체계적으로 알아보자.


## 1. 시스템의 상태 살피기


### top - 스냅샷 한 장

`top` 명령어를 통해 현재 시스템의 상태를 확인할 수 있다.
옵션 없이 실행하는 경우 일정 간격(default 3초)마다 화면을 갱신하면서 정보를 보여준다.
순간의 정보를 확인하려면 `top -b -n 1` 로 스냅샷 정보를 확인할 수 있다.

```bash
$ top -b -n 1
top - 12:28:03 up 20 days, 21:37,  2 users,  load average: 0.14, 0.28, 0.29
작  업: 248 총계,   1 실행, 247 대기,   0 멈춤,   0 좀비
%Cpu:  2.1 us,  2.1 sy,  0.0 ni, 93.8 id,  2.1 wa,  0.0 hi,  0.0 si,  0.0 st
MiB 메모리 :  15717.0 총계,   2035.8 잔여,   2770.2 사용,  11573.9 버퍼/캐시
MiB 스  왑:   4096.0 총계,   4096.0 잔여,      0.0 사용.  12946.8 가용  메모리

    PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND
1069851 testuser  20   0   10464   6592   4408 R   8.3   0.0   0:00.02 top
      1 root      20   0   23836  15344   9788 S   0.0   0.1   1:41.78 systemd
      2 root      20   0       0      0      0 S   0.0   0.0   0:00.61 kthreadd
      3 root      20   0       0      0      0 S   0.0   0.0   0:00.00 pool_workqueue_release
      4 root       0 -20       0      0      0 I   0.0   0.0   0:00.00 kworker/R-rcu_gp
      5 root       0 -20       0      0      0 I   0.0   0.0   0:00.00 kworker/R-sync_wq
      6 root       0 -20       0      0      0 I   0.0   0.0   0:00.00 kworker/R-kvfree_rcu_reclaim
      7 root       0 -20       0      0      0 I   0.0   0.0   0:00.00 kworker/R-slub_flushwq
      8 root       0 -20       0      0      0 I   0.0   0.0   0:00.00 kworker/R-netns
     10 root       0 -20       0      0      0 I   0.0   0.0   0:00.00 kworker/0:0H-kblockd
     13 root       0 -20       0      0      0 I   0.0   0.0   0:00.00 kworker/R-mm_percpu_wq
     14 root      20   0       0      0      0 S   0.0   0.0   0:17.70 ksoftirqd/0
```

1. 현재 시간 / uptime : 서버가 얼마나 구동되었는지. 이 PC는 구동한지 20일 정도 됨.
2. 로그인 사용자 수 / Load Average - 1, 5, 15분 평균: load average는 시스템이 얼마나 많은 일을 하고 있는지 보여주는 값으로, 높으면 서버가 많은 일을 하고 있다는 의미이다. 계산 방식 및 해석은 아래를 참조하자.
3. 작업(Tasks) : 현재 구동 중인 프로세스 개수와 상태별(running/sleeping/stopped/zombie) 분포
4. CPU / Mem / Swap 사용량: swap이 상단에 따로 있다는 것 자체가 swap 사용 여부가 시스템 상태에 중요한 영향을 준다는 의미로 해석할 수 있다.


### top - 프로세스 목록

요약 정보 아래로는 프로세스별 정보가 한 줄씩 나온다. 기본 정렬은 `%CPU` 내림차순이라 지금 CPU를 가장 많이 쓰는 프로세스가 맨 위에 온다. 그중 중요하게 봐야 할 컬럼은 **PR ~ S** 컬럼이다.

|컬럼|의미|자세히|
|---|---|---|
|`PR`|프로세스 실행 우선순위 (커널이 인식하는 실제 값)|1.5절|
|`NI`|PR을 얼마나 조절할지 (nice 값). 기본 PR + NI = 실제 PR|1.5절|
|`VIRT` / `RES` / `SHR` |프로세스가 사용하는 메모리 양 $\rightarrow$ 메모리 누수 여부 판단의 근거|2절|
|`S`|프로세스 상태 (CPU 사용 중? I/O 대기? 유휴?) |1.4절|

#### PR / NI - 우선순위

- 일반 프로세스는 `PR = 20 + NI` 관계를 갖는다. NI의 기본값은 0이므로 대부분의 프로세스가 `PR 20, NI 0`으로 보인다.
- NI는 **-20(가장 높은 우선순위) ~ 19(가장 낮은 우선순위)** 범위이다. 값이 낮을수록 CPU를 먼저, 더 많이 할당받는다.
- 위 출력에서 `kworker/...` 커널 스레드는 `NI -20`, `PR 0`이다. 커널 작업이라 가장 높은 우선순위를 받은 것이다.
- PR에 숫자 대신 `rt`가 보이면 실시간(real-time) 스케줄링 정책으로 동작하는 프로세스다.

#### S - 프로세스 상태

|값|상태|설명|
|---|---|---|
|`R`|Running|CPU에서 실행 중이거나 실행 대기열(run queue)에서 차례를 기다리는 중|
|`S`|Interruptible Sleep|이벤트(입력, 타이머 등)를 기다리며 잠든 상태. 대부분의 프로세스가 이 상태다|
|`D`|Uninterruptible Sleep|주로 디스크 I/O 완료를 기다리는 상태. 시그널로도 깨울 수 없어 `kill -9`도 바로 듣지 않는다|
|`I`|Idle|할 일이 없는 커널 스레드 (위 출력의 `kworker`들)|
|`T` / `t`|Stopped / Traced|`Ctrl+Z` 같은 시그널로 멈췄거나(T), 디버거가 추적 중인(t) 상태|
|`Z`|Zombie|실행은 끝났지만 부모 프로세스가 종료 상태를 회수(`wait()`)하지 않아 프로세스 테이블에 남아 있는 상태|

> `D` 상태 프로세스가 많아지면 I/O 병목을 의심해야 한다. `D` 상태 프로세스는 load average에도 포함되므로 CPU가 한가한데도 load average가 높게 나올 수 있다.

#### 나머지 컬럼

|컬럼|의미|
|---|---|
|`PID`|프로세스 ID|
|`USER`|프로세스를 실행한 사용자 (실효 사용자)|
|`%CPU`|직전 갱신 이후 사용한 CPU 비율. 멀티코어에서는 코어 1개를 100%로 계산하므로 100%를 넘을 수 있다 (예: 4코어를 꽉 쓰면 400%)|
|`%MEM`|전체 물리 메모리 대비 `RES`의 비율|
|`TIME+`|프로세스가 시작된 후 지금까지 사용한 누적 CPU 시간 (`분:초.1/100초`). 실행된 시간(벽시계 시간)이 아니라 CPU를 실제로 점유한 시간이다|
|`COMMAND`|실행 명령 이름. `top -c`로 실행하면 전체 명령줄(인자 포함)이 보인다|

### top - CPU 줄 약어 정리

`%Cpu(s)` 줄은 갱신 간격 동안 CPU 시간이 **어디에 쓰였는지**를 비율로 나눈 것이다. 모든 항목을 더하면 100%가 된다.

```text
%Cpu:  2.1 us,  2.1 sy,  0.0 ni, 93.8 id,  2.1 wa,  0.0 hi,  0.0 si,  0.0 st
```

|약어|원문|의미|높을 때 의심할 것|
|---|---|---|---|
|`us`|user (un-niced user processes)|nice 값을 바꾸지 않은 일반 사용자 프로세스가 사용한 시간|애플리케이션 자체의 연산량이 많음|
|`sy`|system (kernel processes)|커널 코드 실행에 쓴 시간 (시스템 콜, 메모리 관리, 스케줄링 등)|시스템 콜·컨텍스트 스위칭 과다, 커널 내부 경합|
|`ni`|nice (niced user processes)|nice 값을 조정한 사용자 프로세스가 사용한 시간|우선순위를 낮춘 배치 작업 등이 돌고 있음|
|`id`|idle|CPU가 아무 일도 하지 않은 시간|낮으면 CPU가 바쁘다는 뜻|
|`wa`|I/O wait|CPU는 놀고 있지만, 끝나지 않은 디스크 I/O 요청이 있어 기다린 시간|디스크·스토리지 병목|
|`hi`|hardware interrupts|하드웨어 인터럽트(NIC, 디스크 컨트롤러 등) 처리에 쓴 시간|장치 인터럽트 폭주|
|`si`|software interrupts|소프트웨어 인터럽트(softirq) 처리에 쓴 시간. 네트워크 패킷 처리가 대표적이다|네트워크 트래픽 과다|
|`st`|steal|가상 머신에서, 하이퍼바이저가 다른 VM에 CPU를 내주느라 이 VM이 빼앗긴 시간|같은 호스트의 다른 VM과 CPU 경합 (클라우드 VM에서 확인)|

- 위 예시는 `id`가 93.8%이므로 CPU가 거의 놀고 있는 상태다.
- `wa`는 "CPU가 일하는 시간"이 아니라 "놀고 있는데 I/O 때문에 기다리는 시간"이다. `wa`가 높고 `id`가 낮다면 CPU를 늘려도 해결되지 않고, 스토리지를 먼저 봐야 한다.
- 상단 요약에서 숫자 `1`을 누르면 CPU 코어별로 나눠서 볼 수 있다. 전체 평균은 낮은데 특정 코어 하나만 100%인 경우(싱글 스레드 병목)를 찾을 때 유용하다.

## 2. VIRT, RES, SHR

> 세 개 다 현재 프로세스가 사용하는 메모리와 관련된 값으로, `man top` 페이지에서 나오는 정의는 다음과 같다.

```text
VIRT  --  Virtual Memory Size (KiB)
           The total amount of virtual memory used by the task.  It includes all code, data and shared libraries plus pages that
           have been swapped out and pages that have been mapped but not used.

RES  --  Resident Memory Size (KiB)
           A  subset of the virtual address space (VIRT) representing the non-swapped physical memory a task is currently using.
           It is also the sum of the `RSan', `RSfd' and `RSsh' fields.

           It can include private anonymous pages, private pages mapped to files (including program images and shared libraries)
           plus shared anonymous pages.  All such memory is backed by the swap file represented separately under SWAP.

           Lastly, this field may also include shared file-backed pages which, when modified, act as a dedicated swap  file  and
           thus will never impact SWAP.

SHR  --  Shared Memory Size (KiB)
           A subset of resident memory (RES) that may be used by other processes.  It will include shared  anonymous  pages  and
           shared  file-backed  pages.   It  also  includes private pages mapped to files representing program images and shared
           libraries.

```

세 값의 관계는 **VIRT ⊇ RES ⊇ SHR** 이다.

### VIRT - 가상 메모리 전체

task(프로세스)가 **할당받은** 가상 메모리의 전체 크기다. 코드, 데이터, 공유 라이브러리는 물론이고 다음까지 모두 포함한다.

- **swap된 페이지**: 지금은 물리 메모리에 없고 swap 영역으로 밀려난 페이지
- **매핑만 되고 쓰지 않은 페이지**: `malloc()`으로 1GB를 요청하면 커널은 가상 주소 공간만 내주고, 실제 물리 메모리는 그 페이지에 처음 접근할 때 할당한다(demand paging). 이렇게 요청만 하고 아직 건드리지 않은 영역도 VIRT에 잡힌다.

그래서 VIRT는 "이 프로세스가 쓸 수도 있는 최대치"에 가깝다. 실제 메모리 사용량으로 보면 안 된다. JVM처럼 시작할 때 큰 힙을 예약하는 프로세스는 VIRT가 수 GB로 보여도 실제 사용량은 훨씬 적을 수 있다.
즉, 커도 문제가 되지 않는다. 실제 사용 중인 메모리는 **RES** 이며, 실제 메모리 문제는 **RES** 로 판단한다.

### RES - 실제로 물리 메모리에 올라온 양

VIRT 중에서 swap되지 않고 **지금 물리 메모리(RAM)에 올라와 있는** 부분이다. 프로세스의 실제 메모리 사용량을 볼 때는 이 값을 기준으로 한다. `%MEM`도 이 값으로 계산한다.

man 페이지 설명처럼 RES는 세 가지를 합한 값이다.

|구성 요소|의미|예시|
|---|---|---|
|`RSan`|Resident Anonymous: 파일과 연결되지 않은 메모리|힙(`malloc`), 스택|
|`RSfd`|Resident File-backed: 파일을 메모리에 매핑한 영역|실행 파일 코드, 공유 라이브러리(`.so`)|
|`RSsh`|Resident Shared: 공유 익명 메모리|`shm_open`, tmpfs 등 공유 메모리|

- RES에는 다른 프로세스와 공유하는 페이지도 들어간다. 그래서 **모든 프로세스의 RES를 더하면 실제 사용 중인 물리 메모리보다 커진다.** 공유 라이브러리를 프로세스마다 중복으로 셌기 때문이다.
- **메모리 누수**를 판단할 때는 RES를 본다. 프로세스가 하는 일이 같은데도 시간이 지날수록 RES가 계속 늘어나기만 한다면 누수를 의심할 수 있다.

### SHR - 다른 프로세스와 공유할 수 있는 양

RES 중에서 **다른 프로세스와 공유될 수 있는** 부분이다. 공유 익명 페이지와 공유 파일 매핑 페이지가 여기에 들어간다.

- 실행 파일 이미지나 공유 라이브러리처럼 파일에 매핑된 페이지는 private으로 매핑되어 있어도 SHR에 포함된다. 그래서 SHR은 "지금 실제로 공유 중인 양"이 아니라 "**공유될 수 있는** 양"이다.
- `RES - SHR`을 계산하면 해당 프로세스만 쓰는 메모리(private 메모리)를 대략 추정할 수 있다. 프로세스를 종료했을 때 회수되는 메모리는 대체로 이 값에 가깝다.


### SHR의 대표적인 예 - glibc

> 대부분의 리눅스 프로세스는 `glibc`라는 라이브러리를 참조한다.
프로세스마다 glibc 내용을 메모리에 따로 올리면 공간 낭비이므로 커널은 **공유 메모리** 개념을 도입해, 여러 프로세스가 함께 쓰는 라이브러리는 공유 메모리 영역에 한 번만 올려 함께 쓰도록 했다.

### 교차 검증 - /proc으로 직접 확인

`top` 값이 어디서 오는지 `/proc/<PID>/status` 와 대조해볼 수 있다. (`dmidecode` <-> `free` 교차검증과 같음)

```
# 예: 메모리를 많이 쓰는 프로세스 상위 5개 (RES 기준)
# top -b -n 1 -o RES | head -12

top - 12:33:21 up 21 days, 21:43,  2 users,  load average: 0.84, 0.89, 0.52
작  업: 251 총계,   2 실행, 249 대기,   0 멈춤,   0 좀비
%Cpu:  2.2 us,  2.2 sy,  0.0 ni, 91.1 id,  4.4 wa,  0.0 hi,  0.0 si,  0.0 st
MiB 메모리 :  15717.0 총계,   1539.9 잔여,   2739.0 사용,  12102.9 버퍼/캐시
MiB 스  왑:   4096.0 총계,   4096.0 잔여,      0.0 사용.  12978.0 가용  메모리

    PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND
   2074 testuser  20   0 4361192 299500 126272 S  16.7   1.9 308:01.41 gnome-s+
  11696 testuser  20   0 1842096 262572 112648 R  25.0   1.6      9,20 gnome-s+
   4305 testuser  20   0 1808412 261124 130280 S   0.0   1.6  63:47.01 TesterQ_+
1954193 testuser  30  10 1069020 232348 126400 S   0.0   1.4   1:07.62 update-+
    279 root      19  -1  345868 229812 227508 S   0.0   1.4   4:39.96 systemd+

# 그 중 하나의 PID로 커널이 가진 원본 값 확인
# grep -E 'VmSize|VmRSS|RssFile|RssShmem' /proc/<PID>/status

testuser@testuser-MINIPC-PN42:~$ grep -E 'VmSize|VmRSS|RssFile|RssShmem' /proc/4305/status
VmSize:  1808412 kB
VmRSS:    261124 kB
RssFile:          128400 kB
RssShmem:           1880 kB

```

## 3. VIRT와 RES & Memory Commit

