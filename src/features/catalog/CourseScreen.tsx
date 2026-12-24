import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as WebBrowser from "expo-web-browser";
import { ChevronLeft, Heart, SearchX, ShoppingCart, WifiOff } from "lucide-react-native";
import { useRef, useState, type ComponentRef } from "react";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text as RNText, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCartCount } from "@/features/cart/cart-data";
import { toApiError } from "@/shared/api/errors";
import { Button, colors, EmptyState, Screen, Skeleton, Notice } from "@/shared/ui";
import { chaptersOf, courseMinutes } from "./course-model";
import { RoundImage } from "./CourseCard";
import { Curriculum } from "./Curriculum";
import { PreviewSheet } from "./PreviewSheet";
import type { CourseLesson } from "./course-model";
import { PurchaseBar, type PurchaseMode } from "./PurchaseBar";
import { Reviews } from "./Reviews";
import { useCoursePage } from "./course-page-data";
import { useCoursePurchase } from "./course-purchase";
import { Cover, Intro, Overview, PathSection, Related, RoundButton, TabStrip } from "./course-sections";
import { Ticket, type BuyState } from "./course-ticket";

/** The course page (cinx-web CourseDetailRoute on a phone): hero and ticket, section tabs, overview, path, outline, instructor, reviews, related. */
export function CourseScreen() {
  const { id: courseId = "" } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation(["course", "common", "cart", "mLearn"]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const cartCount = useCartCount().data ?? 0;
  const { course, found, curriculum, paths, enrolled, owned, cart, wishlist, progress, last, instructorCourses, related, plan } = useCoursePage(courseId);
  const inCart = Boolean(cart.data?.some((item) => item.courseId === courseId));
  const wishlisted = Boolean(wishlist.data?.some((item) => item.courseId === courseId));
  const purchase = useCoursePurchase(courseId, inCart, wishlisted);
  const notice = purchase.notice;
  // a deep link can open this page with nothing under it: back then lands on Home
  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

  // the tab strip and the bottom bar follow the scroll: the section in view lights its tab, the bar shows once the ticket is gone
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [previewing, setPreviewing] = useState<CourseLesson | null>(null);
  const [viewH, setViewH] = useState(0);
  const [ticket, setTicket] = useState({ y: 0, h: 0 });
  const [strip, setStrip] = useState(0);
  const [active, setActive] = useState("overview");
  const [away, setAway] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [covered, setCovered] = useState(false);
  const [tops, setTops] = useState<Record<string, number>>({});
  // the compact bar once the cover is gone: the status bar inset, a 52dp title row and the 44dp tab strip
  const BAR_H = insets.top + 52;
  const NAV_H = BAR_H + 44;

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const y = e.nativeEvent.contentOffset.y;
    const ids = Object.entries(tops).sort((a, b) => a[1] - b[1]);
    const passed = ids.filter(([, top]) => top - NAV_H - 24 <= y);
    setActive(passed[passed.length - 1]?.[0] ?? "overview");
    const ticketEnd = ticket.y + ticket.h - NAV_H;
    setAway(ticket.h > 0 && (y + viewH <= ticket.y || y >= ticketEnd));
    setStuck(strip > 0 && y >= strip - BAR_H);
    // the title bar takes over as soon as the cover is gone, so the round buttons never sit bare on the dark ticket
    setCovered(y >= insets.top + 250 - BAR_H);
  }
  const mark = (id: string) => (e: LayoutChangeEvent) => {
    const y = e.nativeEvent.layout.y;
    setTops((now) => (now[id] === y ? now : { ...now, [id]: y }));
  };
  const jump = (id: string) => scroller.current?.scrollTo({ y: Math.max(0, (tops[id] ?? 0) - NAV_H + 8), animated: true });

  if (course.isPending) {
    return (
      <View className="flex-1 bg-canvas">
        <View style={{ height: insets.top + 250, backgroundColor: colors.ink }} />
        <View className="-mt-6 flex-1 gap-3.5 rounded-t-[24px] bg-canvas px-4 pt-6">
          <Skeleton className="h-6 w-32 rounded-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-full" />
        </View>
        <View className="absolute left-3" style={{ top: insets.top + 6 }}>
          <RoundButton label={t("mLearn:course.back")} onPress={goBack}>
            <ChevronLeft size={22} color={colors.white} />
          </RoundButton>
        </View>
      </View>
    );
  }
  const notFound = (course.isError && toApiError(course.error)?.status === 404) || (course.isSuccess && !found);
  if (notFound) {
    return (
      <Screen title={t("mLearn:course.pageTitle")}>
        <EmptyState
          lucide={SearchX}
          title={t("course:notfound.title")}
          body={t("course:notfound.text")}
          action={<Button variant="secondary" className="mt-2" label={t("course:error.explore")} onPress={() => router.replace("/courses")} />}
        />
      </Screen>
    );
  }
  if (course.isError || !found) {
    return (
      <Screen title={t("mLearn:course.pageTitle")}>
        <EmptyState
          lucide={WifiOff}
          title={t("course:error.title")}
          body={t("course:error.text")}
          action={
            <View className="mt-2 gap-2">
              <Button variant="tactile" label={t("common:state.retry")} loading={course.isFetching} onPress={() => void course.refetch()} />
              <Button variant="secondary" label={t("course:error.explore")} onPress={() => router.replace("/courses")} />
            </View>
          }
        />
      </Screen>
    );
  }

  const chapters = chaptersOf(curriculum.data);
  const lessons = chapters.flatMap((c) => c.lessons);
  const minutes = courseMinutes(found, lessons);
  // the first path (by sortOrder) that holds this course
  const path = [...(paths.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder).find((p) => p.courses.some((c) => c.id === courseId)) ?? null;
  const completed = progress.data?.completed ?? new Set<string>();
  const summary = progress.data?.summary;
  const total = summary?.totalItems || lessons.length;
  const done = summary?.completedItems ?? completed.size;
  const mode: PurchaseMode = owned ? "owned" : inCart ? "incart" : "buy";
  const outcomes = found.outcomes?.filter(Boolean) ?? [];
  const promo = found.promoVideoUrl;

  // an owner resumes at the last lesson touched, else the first one not done
  const at = owned && last.data ? lessons.find((l) => l.id === last.data?.lessonId) : undefined;
  const resume = owned ? (at ?? lessons.find((l) => !completed.has(l.id)) ?? lessons[0]) : undefined;
  const learn = (lessonId = resume?.id) =>
    router.push({ pathname: "/learn/[courseId]", params: lessonId ? { courseId, lessonId } : { courseId } });

  const buy: BuyState = {
    course: found,
    mode,
    plan,
    progress: owned ? { done, total } : null,
    wishlisted,
    busy: purchase.busy,
    onLearn: () => learn(),
    onAdd: () => void purchase.addToCart(),
    onBuyNow: () => void purchase.buyNow(),
    onViewCart: () => router.push("/cart"),
    onToggleWishlist: () => void purchase.toggleWishlist(),
  };

  const links = [
    { id: "overview", label: t("course:stage.tabOverview") },
    ...(path ? [{ id: "path", label: t("course:v4.navPath") }] : []),
    { id: "outline", label: t("mLearn:course.tabOutline") },
    ...(found.instructor?.name ? [{ id: "instructor", label: t("course:stage.tabInstructor") }] : []),
    { id: "reviews", label: t("mLearn:course.tabReviews") },
  ];
  const canWish = mode === "buy" && !plan?.held;
  const flat = covered;

  return (
    <View className="flex-1 bg-canvas">
      {focused ? <StatusBar style={covered ? "dark" : "light"} /> : null}
      <ScrollView
        ref={scroller}
        onScroll={onScroll}
        scrollEventThrottle={32}
        onLayout={(e) => setViewH(e.nativeEvent.layout.height)}
        contentContainerStyle={{ paddingBottom: 110 }}
      >
        <Cover course={found} top={insets.top} onPromo={promo ? () => void WebBrowser.openBrowserAsync(promo) : undefined} />
        <Intro course={found} path={path} minutes={minutes} lessonCount={lessons.length} onPath={() => jump("path")} />
        <View onLayout={(e) => setTicket({ y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height })} className="px-4 pt-5">
          <Ticket s={buy} path={path} minutes={minutes} lessonCount={lessons.length} />
        </View>
        <View onLayout={(e) => setStrip(e.nativeEvent.layout.y)} className="pb-1 pt-6">
          <TabStrip links={links} active={active} onPick={jump} />
        </View>

        {notice ? (
          <View className="px-4 pt-4">
            <Notice tone="bad">{notice}</Notice>
          </View>
        ) : null}

        <View onLayout={mark("overview")} className="px-4 pt-6">
          <Overview course={found} lessons={lessons} minutes={minutes} outcomes={outcomes} />
        </View>

        {path ? (
          <View onLayout={mark("path")} className="px-4 pt-10">
            <PathSection course={found} path={path} onOpenPath={() => router.push({ pathname: "/paths/featured/[id]", params: { id: path.id } })} onOpenCourse={(id) => router.push({ pathname: "/courses/[id]", params: { id } })} />
          </View>
        ) : null}

        <View onLayout={mark("outline")} className="px-4 pt-10">
          <RNText className="pb-4 font-sans-extrabold text-xl tracking-[-0.3px] text-fg">{t("course:journey.title")}</RNText>
          {curriculum.isPending ? (
            <View className="gap-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16 rounded-xl" />
              ))}
            </View>
          ) : curriculum.isError ? (
            <EmptyState lucide={WifiOff} title={t("course:section.failed")} action={<Button variant="tactile" className="mt-2" label={t("common:state.retry")} onPress={() => void curriculum.refetch()} />} />
          ) : (
            <Curriculum
              chapters={chapters}
              owned={owned}
              completed={completed}
              hasCertificate={Boolean(found.hasCertificate)}
              certificateTitle={found.certificateTitle}
              onOpenLesson={(lessonId) => learn(lessonId)}
              onPreviewLesson={setPreviewing}
            />
          )}
        </View>

        {found.instructor?.name ? (
          <View onLayout={mark("instructor")} className="px-4 pt-10">
            <RNText className="pb-4 font-sans-extrabold text-xl tracking-[-0.3px] text-fg">{t("course:stage.tabInstructor")}</RNText>
            <Pressable
              accessibilityRole="button"
              disabled={!found.instructor.id}
              onPress={() => router.push({ pathname: "/instructors/[id]", params: { id: found.instructor!.id! } })}
              className="flex-row items-start gap-4 rounded-xl bg-surface p-4 active:bg-soft"
            >
              <RoundImage uri={found.instructor.avatarUrl} size={64} ring="border-brand-subtle" />
              <View className="min-w-0 flex-1">
                <RNText className="font-sans-extrabold text-lg text-fg">{found.instructor.name}</RNText>
                {found.instructor.bio ? <RNText className="mt-1.5 font-sans text-sm leading-[21px] text-fg-muted">{found.instructor.bio}</RNText> : null}
                {found.instructor.id && instructorCourses.data ? (
                  <RNText className="mt-2 font-sans-bold text-sm text-brand">{t("course:side.courses", { n: instructorCourses.data })}</RNText>
                ) : null}
              </View>
            </Pressable>
          </View>
        ) : null}

        <View onLayout={mark("reviews")} className="px-4 pt-10">
          <Reviews courseId={courseId} />
        </View>

        {related.data && related.data.length > 0 ? <Related title={t("course:related", { category: found.category?.name ?? "" })} courses={related.data} owned={enrolled.data} /> : null}
      </ScrollView>

      <PreviewSheet courseId={courseId} lesson={previewing} onClose={() => setPreviewing(null)} />

      {covered ? (
        <Animated.View entering={FadeIn.duration(140).reduceMotion(ReduceMotion.System)} className="absolute inset-x-0 top-0 border-b border-line bg-canvas" style={{ paddingTop: insets.top }}>
          <View className="h-[52px] justify-center" style={{ paddingLeft: 60, paddingRight: canWish ? 108 : 60 }}>
            <RNText numberOfLines={1} className="font-sans-extrabold text-base text-fg">
              {found.title}
            </RNText>
          </View>
          {stuck ? (
            <View className="h-11 justify-center">
              <TabStrip links={links} active={active} onPick={jump} />
            </View>
          ) : null}
        </Animated.View>
      ) : null}

      <View pointerEvents="box-none" className="absolute inset-x-0 top-0 flex-row items-center justify-between px-3" style={{ paddingTop: insets.top + 6 }}>
        <RoundButton label={t("mLearn:course.back")} onPress={goBack} flat={flat}>
          <ChevronLeft size={22} color={flat ? colors.fg : colors.white} />
        </RoundButton>
        <View className="flex-row gap-2">
          {canWish ? (
            <RoundButton label={wishlisted ? t("course:bar.unwishlist") : t("course:bar.wishlist")} onPress={buy.onToggleWishlist} flat={flat} selected={wishlisted}>
              <Heart size={19} color={wishlisted ? colors.bad : flat ? colors.fg : colors.white} fill={wishlisted ? colors.bad : "none"} />
            </RoundButton>
          ) : null}
          <RoundButton label={t("common:nav.cart")} onPress={() => router.push("/cart")} flat={flat}>
            <ShoppingCart size={19} color={flat ? colors.fg : colors.white} />
            {cartCount ? (
              <View className="absolute -right-0.5 -top-0.5 h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1">
                <RNText className="font-sans-extrabold text-[10px] leading-3 text-on-brand">{cartCount > 9 ? "9+" : cartCount}</RNText>
              </View>
            ) : null}
          </RoundButton>
        </View>
      </View>

      {away ? (
        <PurchaseBar
          course={found}
          mode={mode}
          plan={plan}
          progress={buy.progress}
          wishlisted={wishlisted}
          busy={buy.busy}
          onLearn={buy.onLearn}
          onAdd={buy.onAdd}
          onBuyNow={buy.onBuyNow}
          onRemove={purchase.remove}
          onViewCart={buy.onViewCart}
          onToggleWishlist={buy.onToggleWishlist}
        />
      ) : null}
    </View>
  );
}
