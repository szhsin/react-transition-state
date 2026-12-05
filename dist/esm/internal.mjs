import * as React from "react";
const STATUS = [
	"preEnter",
	"entering",
	"entered",
	"preExit",
	"exiting",
	"exited",
	"unmounted"
];
const getState = (status) => ({
	$: status,
	status: STATUS[status],
	isEnter: status < 3,
	isMounted: status !== 6,
	isResolved: status === 2 || status > 4
});
const startOrEnd = (unmounted) => unmounted ? 6 : 5;
const getEndStatus = (status, unmountOnExit) => {
	switch (status) {
		case 1:
		case 0: return 2;
		case 4:
		case 3: return startOrEnd(unmountOnExit);
	}
};
const getTimeout = (timeout) => typeof timeout === "object" ? [timeout.enter, timeout.exit] : [timeout, timeout];
const cancel = (config) => {
	clearTimeout(config.t);
	cancelAnimationFrame(config.r);
};
/**
* An effect which is only used for its cleanup, to cancel what is pending on unmount.
* An insertion effect is cleaned up on unmount alone, whereas other effects are also cleaned up
* by StrictMode and while hidden by Activity, where a pending transition has to carry on.
* It was added in React 18; earlier versions have neither of those, so a plain effect does.
* It is read from a copy of React, as bundlers reject a missing export on those versions.
*/
const useUnmount = { ...React }.useInsertionEffect || React.useEffect;
const nextTick = (callback, config) => {
	config.r = requestAnimationFrame(() => {
		config.r = requestAnimationFrame(callback);
	});
};
export { STATUS, cancel, getEndStatus, getState, getTimeout, nextTick, startOrEnd, useUnmount };
