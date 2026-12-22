npm run unit-tests
UT=$?
npm run e2e
E2E=$?
npm run e2e:canvas-read
CANVAS_READ=$?
exit $((UT + E2E + CANVAS_READ))