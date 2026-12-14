export const layoutMinimal = {
  chart: {
    parentHeightOffset: 0,
  },
  grid: {
    show: false,
    padding: {
      left: 0,
      right: 0,
      // The plot down to the card's bottom edge: ApexCharts keeps room for the x-axis labels, hidden here. Not with
      // chart.offsetY, which moved the drawing out of its box, over what is under the chart
      bottom: -15,
    },
  },
  xaxis: {
    labels: {
      show: false,
    },
    axisBorder: {
      show: false,
    },
    axisTicks: {
      show: false,
    },
    crosshairs: {
      show: true,
    },
    tooltip: {
      enabled: false,
    },
  },
  yaxis: {
    show: false,
    showAlways: true,
    tooltip: {
      enabled: true,
    },
  },
  legend: {
    position: 'top',
  },
};
