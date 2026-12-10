// dl-menu options
$(function() {
  var $menu = $( '#dl-menu' );
  $menu.dlmenu({
    animationClasses : { classin : 'dl-animate-in', classout : 'dl-animate-out' }
  });

  // 마우스가 있는 큰 화면: 나침반 버튼에 마우스를 올리면 메뉴를 열고, 메뉴 영역을 벗어나면 닫는다.
  // (작은 화면·터치 기기는 기존처럼 클릭으로만 동작)
  if (!window.matchMedia || !window.matchMedia('(hover: hover) and (min-width: 48em)').matches) return;

  var $trigger = $menu.children('.dl-trigger');
  var closeTimer = null;
  function cancelClose() {
    window.clearTimeout(closeTimer);
  }

  $trigger.on('mouseenter', function() {
    cancelClose();
    $menu.dlmenu('openMenu');
  });
  $menu.on('mouseenter', cancelClose); // 닫히기 전에 다시 들어오면 유지
  $menu.on('mouseleave', function() {
    cancelClose();
    // 대각선으로 움직이다 잠깐 벗어나도 바로 닫히지 않도록 약간 늦게 닫는다.
    closeTimer = window.setTimeout(function() {
      $menu.dlmenu('closeMenu');
    }, 250);
  });
  // 오버로 이미 열린 상태에서 버튼을 클릭해도 닫히지 않게 한다(닫기는 영역 이탈, 바깥 클릭, Esc).
  $trigger.off('click.dlmenu').on('click.dlmenu', function() {
    cancelClose();
    $menu.dlmenu('openMenu');
    return false;
  });
  $(document).on('keydown', function(event) {
    if (event.key === 'Escape') $menu.dlmenu('closeMenu');
  });
});
// 뒤로 가기 시 bfcache에서 복원된 페이지는 fadeOut 상태 그대로 보이므로 다시 표시한다.
window.addEventListener('pageshow', function(event) {
  if (event.persisted) {
    $(".container, .wrapper").removeClass("fadeOut").addClass("fadeIn");
  }
});

// 주제별 포스트 목록 패널: 클릭으로 열고 닫기 (마우스 오버는 CSS로 처리)
$(function() {
  var $drawer = $(".category-drawer");
  if (!$drawer.length) return;
  var $toggle = $drawer.find(".category-drawer-toggle");

  function setOpen(open) {
    $drawer.toggleClass("is-open", open);
    $toggle.attr("aria-expanded", open ? "true" : "false");
  }

  $toggle.on("click", function(event) {
    event.stopPropagation();
    setOpen(!$drawer.hasClass("is-open"));
  });
  // 패널 바깥을 누르거나 Esc를 누르면 닫는다.
  $(document).on("click", function(event) {
    if (!$(event.target).closest(".category-drawer").length) setOpen(false);
  });
  $(document).on("keydown", function(event) {
    if (event.key === "Escape" && $drawer.hasClass("is-open")) {
      setOpen(false);
      $toggle.trigger("focus");
    }
  });
});

// Add lightbox class to all image links
$("a[href$='.jpg'],a[href$='.jpeg'],a[href$='.JPG'],a[href$='.png'],a[href$='.gif']").addClass("image-popup");

// FitVids options
$(function() {
  $(".content").fitVids();
});

// All others
$(document).ready(function() {
    // zoom in/zoom out animations
    if ($(".container").hasClass('fadeOut')) {
        $(".container").removeClass("fadeOut").addClass("fadeIn");
    }
    if ($(".wrapper").hasClass('fadeOut')) {
        $(".wrapper").removeClass("fadeOut").addClass("fadeIn");
    }
    $(".zoombtn").click(function() {
        $(".container").removeClass("fadeIn").addClass("fadeOut");
        $(".wrapper").removeClass("fadeIn").addClass("fadeOut");
    });
    // go up button
    $.goup({
        trigger: 500,
        bottomOffset: 10,
        locationOffset: 20,
        containerRadius: 0,
        containerColor: '#fff',
        arrowColor: '#000',
        goupSpeed: 'normal'
    });
	$('.image-popup').magnificPopup({
    type: 'image',
    tLoading: 'Loading image #%curr%...',
    gallery: {
      enabled: true,
      navigateByImgClick: true,
      preload: [0,1] // Will preload 0 - before current, and 1 after the current image
    },
    image: {
      tError: '<a href="%url%">Image #%curr%</a> could not be loaded.',
    },
    removalDelay: 300, // Delay in milliseconds before popup is removed
    // Class that is added to body when popup is open. 
    // make it unique to apply your CSS animations just to this exact popup
    mainClass: 'mfp-fade'
  });
});
