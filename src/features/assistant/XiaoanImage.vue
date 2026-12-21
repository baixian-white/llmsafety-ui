<script setup lang="ts">
import { useId } from 'vue'
import xiaoan from '@/assets/xiaoan.png'

defineProps<{ avatar?: boolean }>()
const outline = `xiaoan-${useId()}`
</script>

<template>
  <span v-if="avatar" aria-hidden="true" class="xiaoan-avatar"></span>
  <svg v-else viewBox="232 6 522 1006" aria-hidden="true" focusable="false" class="xiaoan-figure">
    <!-- The original 1024px portrait has a white backdrop. Clip it in source coordinates. -->
    <defs>
      <clipPath :id="outline">
        <path d="
          M 549 31 C 527 9 490 13 462 31 C 429 58 411 91 400 131
          Q 394 149 376 137 Q 375 150 387 164
          C 377 186 369 211 394 230 Q 410 252 435 254
          Q 459 252 477 258 L 469 271 L 435 286
          C 408 296 404 324 385 362 Q 374 349 353 350 L 339 341
          C 328 327 317 327 305 317 Q 295 313 299 325 L 316 339
          C 293 336 254 323 252 334 Q 239 339 251 344
          C 262 354 297 361 313 372 L 319 382 C 306 417 345 480 400 467
          Q 383 502 399 514 L 397 536 Q 396 543 410 544
          L 418 618 Q 438 721 438 858 L 448 920
          C 422 950 399 950 405 984 Q 439 1001 497 979 L 542 973
          Q 547 964 537 929 L 544 924 C 550 882 539 890 534 850
          L 525 762 L 510 623 C 531 703 548 752 564 807
          L 606 926 L 643 921 C 645 941 644 954 657 970 L 668 995
          Q 684 1008 728 994 C 751 984 736 957 721 941
          L 700 895 L 708 892 Q 705 851 683 827
          L 631 699 L 612 638 L 594 544 L 604 538 L 602 518
          Q 614 505 609 482 C 667 500 689 430 673 401
          L 647 356 L 660 310 Q 662 301 644 305 L 617 309
          C 610 287 581 282 551 261 Q 610 266 636 226
          Q 651 203 646 181 L 634 120 C 624 61 586 26 549 31 Z
        " />
      </clipPath>
    </defs>
    <image :href="xiaoan" width="1024" height="1024" :clip-path="`url(#${outline})`" />
  </svg>
</template>

<style scoped>
.xiaoan-avatar {
  flex: none;
  border-radius: 50%;
  background: white url('@/assets/xiaoan.png') center top / 310% auto no-repeat;
}
.xiaoan-figure {
  display: block;
  aspect-ratio: 522 / 1006;
  pointer-events: none;
  user-select: none;
}
</style>
