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

그 아래로는 각 프로세스의 PID, 메모리 사용률, 상태, CPU 점유 시간 등으로 중요하게 봐야할 컬럼은 **PR ~ S** 컬럼.

|컬럼|의미|자세히|
|---|---|---|
|`PR`|프로세스 실행 우선순위 (커널이 인식하는 실제 값)|1.5절|
|`NI`|PR을 얼마나 조절할지 (nice 값). 기본 PR + NI = 실제 PR|1.5절|
|`VIRT` / `RES` / `SHR` |프로세스가 사용하는 메모리 양 $\rightarrow$ 메모리 누수 여부 판단의 근거|1.2, 1.3절|
|`S`|프로세스 상태 (CPU 사용 중? I/O 대기? 유휴?) |1.4절|

### top - CPU 줄 약어 정리

- `us`(un-niced user processes) : 사용자 수
- `sy`(system, kernel processes) : ?
- `ni` (niced user processes) 
- `id` (idle) :
- `wa` (waiting for I/O completion) : 
- `hi`, `si` (hardware interrupt, s/w interrupt) : 
- `st` (stolen from vm by the hypervisor) :

## 2. VIRT, RES, SHR

> 세 개 다 현재 프로세스가 사용하는 메모리와 관련된 값으로, `map top` 페이지에서 나오는 정의는 다음과 같다.

```bash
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

- VIRT : task(프로세스)가 사용하는 가상 메모리의 전체 용량(코드, 데이터, 공유 라이브러리, swap 된 페이지까지 전부)
- RES : 그 중 실제로 물리 메모리에 올려서 사용하고 있는 양
- SHR : 다른 프로세스와 공유하고 있는 shared memory의 양


### SHR의 대표적인 예 - glibc

> 대부분의 리눅스 프로세스는 `glibc`라는 라이브러리를 참조한다.
프로세스마다 glibc 내용을 메모리에 따로 올리면 공간 낭비이므로 커널은 **공유 메모리** 개념을 도입해, 여러 프로세스가 함께 쓰는 라이브러리는 공유 메모리 영역에 한 번만 올려 함께 쓰도록 했다.

