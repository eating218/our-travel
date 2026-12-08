import { tripData, type TripDay } from "../data/tripData";
import type { CustomItemsByDay, BaseItemOverrides } from "../hooks/useCustomItinerary";

function addDaysToDate(
  dateString: string,
  daysToAdd: number
) {
  const parts =
    dateString
      .split("-")
      .map(Number);


  if (
    parts.length !== 3 ||
    parts.some(
      (part) =>
        !Number.isFinite(part)
    )
  ) {
    return dateString;
  }


  const [
    year,
    month,
    day,
  ] = parts;


  // 使用 UTC 做純日期運算，
  // 避免 DST / timezone 造成日期偏移。
  const date =
    new Date(
      Date.UTC(
        year,
        month - 1,
        day
      )
    );


  date.setUTCDate(
    date.getUTCDate() +
      daysToAdd
  );


  const nextYear =
    date.getUTCFullYear();

  const nextMonth =
    String(
      date.getUTCMonth() + 1
    ).padStart(
      2,
      "0"
    );

  const nextDay =
    String(
      date.getUTCDate()
    ).padStart(
      2,
      "0"
    );


  return `${nextYear}-${nextMonth}-${nextDay}`;
}


// ========================================
// DERIVE ITINERARY DAYS
// ========================================

export function createDerivedDays(
  startDate: string,
  endDate: string
): TripDay[] {

  const start =
    new Date(
      `${startDate}T00:00:00`
    );

  const end =
    new Date(
      `${endDate}T00:00:00`
    );


  const difference =
    end.getTime() -
    start.getTime();


  const totalDays =
    Math.floor(
      difference /
        (
          1000 *
          60 *
          60 *
          24
        )
    ) + 1;


  if (
    !Number.isFinite(
      totalDays
    ) ||
    totalDays <= 0
  ) {
    return [];
  }


  return Array.from(
    {
      length:
        totalDays,
    },
    (
      _,
      index
    ) => {

      const dayNumber =
        index + 1;


      const baseDay =
        tripData.days.find(
          (day) =>
            day.day ===
            dayNumber
        );


      if (
        baseDay
      ) {

        return {
          ...baseDay,

          date:
            addDaysToDate(
              startDate,
              index
            ),
        };
      }


      return {
        day:
          dayNumber,

        date:
          addDaysToDate(
            startDate,
            index
          ),

        title:
          "自由行程",

        subtitle:
          "尚未安排",

        items:
          [],
      };

    }
  );
}

export function resolveItineraryDay(day: TripDay, customItemsByDay: CustomItemsByDay, baseItemOverrides: BaseItemOverrides, hiddenBaseItemIds: string[]): TripDay {
  const visibleBaseItems =
    tripData.days.flatMap(
      (sourceDay) =>

        sourceDay.items.flatMap(
          (item) => {

            if (
              hiddenBaseItemIds.includes(
                item.id
              )
            ) {
              return [];
            }


            const override =
              baseItemOverrides[
                item.id
              ];


            const targetDay =
              override?.day ??
              sourceDay.day;


            if (
              targetDay !==
              day.day
            ) {
              return [];
            }


            return [
              override?.item ??
                item,
            ];

          }
        )
    );


  // ========================================
  // CUSTOM ITEMS
  // ========================================

  const customItems =
    customItemsByDay[
      day.day
    ] ?? [];


  // ========================================
  // CURRENT DAY
  // ========================================

  return {
    ...day,

    items: [
      ...visibleBaseItems,
      ...customItems,
    ].sort(
      (
        a,
        b
      ) =>
        a.startTime.localeCompare(
          b.startTime
        )
    ),
  };


}
