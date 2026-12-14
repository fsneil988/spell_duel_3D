"""Small adapter between Python spell choreography and Three.js objects."""

from functools import reduce
from importlib import import_module
from inspect import signature
from math import atan2, ceil, cos, e, exp, floor, fmod, hypot, inf, log, log2, nan, pi, sin, sqrt, tan

import js
from pyodide.ffi import JsProxy, create_proxy, to_js


MISSING = object()
Float32Array = js.Float32Array
Float64Array = js.Float64Array
Uint8Array = js.Uint8Array
Uint16Array = js.Uint16Array
Uint32Array = js.Uint32Array
Set = set
Map = js.Map
loop_range = range
Boolean = bool
Number = float
integer = int
matchMedia = getattr(js, 'matchMedia', None)


class Record(dict):
    """Named fields for structured spell data, exported as plain JS objects."""

    def __getattr__(self, name):
        return self.get(name)

    def __setattr__(self, name, value):
        self[name] = value
        if '_js_record' in self.__dict__:
            setattr(self._js_record, name, marshal(value))

    def to_js(self):
        if '_js_record' not in self.__dict__:
            object.__setattr__(self, '_js_record', js.Object.new())
            for name, value in self.items():
                setattr(self._js_record, name, marshal(value))
        return self._js_record


def marshal(value):
    if callable(value) and not isinstance(value, JsProxy):
        return create_proxy(value)
    if isinstance(value, Record):
        return value.to_js()
    if isinstance(value, (list, tuple)):
        return to_js([marshal(member) for member in value])
    if isinstance(value, dict):
        return Record(value).to_js()
    return value


def construct(constructor, *args):
    return constructor.new(*(marshal(arg) for arg in args))


def invoke(function, *args):
    return function(*(marshal(arg) for arg in args))


def absent(value):
    return value is None or type(value).__name__ == 'JsNull'


def get(item, key):
    if absent(item):
        return None
    if isinstance(item, dict):
        return item.get(key)
    if isinstance(key, int):
        return item[key] if -len(item) <= key < len(item) else None
    return getattr(item, key, None)


field = get


def coalesce(value, fallback):
    return fallback() if absent(value) else value


def call_optional(function, *args):
    if not absent(function):
        return invoke(function, *args)


def remainder(value, divisor):
    result = fmod(value, divisor)
    return int(result) if result.is_integer() else result


def random():
    return js.Math.random()


def js_round(value):
    return floor(value + .5)


def sign(value):
    return (value > 0) - (value < 0)


def js_type(value):
    return 'function' if callable(value) else 'undefined' if value is None else 'object'


def _mapper(callback):
    try:
        params = list(signature(callback).parameters.values())
    except (TypeError, ValueError):
        return callback
    if any(param.kind == param.VAR_POSITIONAL for param in params):
        return callback
    count = sum(param.kind in (param.POSITIONAL_ONLY, param.POSITIONAL_OR_KEYWORD) for param in params)
    return lambda *values: callback(*values[:count])


def array_from(source, transform=None):
    values = range(int(source['length'])) if isinstance(source, dict) else source
    if transform is None:
        return [None] * len(values) if isinstance(source, dict) else list(values)
    transform = _mapper(transform)
    return [transform(None if isinstance(source, dict) else value, index)
            for index, value in enumerate(values)]


def sequence_map(sequence, callback):
    mapper = _mapper(callback)
    return [mapper(value, i, sequence) for i, value in enumerate(sequence)]


def sequence_forEach(sequence, callback):
    mapper = _mapper(callback)
    for i, value in enumerate(sequence):
        mapper(value, i, sequence)


def sequence_flatMap(sequence, callback):
    return [member for result in sequence_map(sequence, callback) for member in result]


def sequence_reduce(sequence, callback, start):
    return reduce(callback, sequence, start)


def sequence_find(sequence, callback):
    mapper = _mapper(callback)
    return next((value for i, value in enumerate(sequence) if mapper(value, i, sequence)), None)


def sequence_findIndex(sequence, callback):
    mapper = _mapper(callback)
    return next((i for i, value in enumerate(sequence) if mapper(value, i, sequence)), -1)


def sequence_slice(sequence, start=0, stop=None):
    return list(sequence)[start:stop]


def sequence_includes(sequence, value):
    return value in sequence


def sequence_fill(sequence, value):
    for index in range(len(sequence)):
        sequence[index] = value
    return sequence


def sequence_some(sequence, callback):
    return bool(sequence_findIndex(sequence, callback) >= 0)


def sequence_every(sequence, callback):
    mapper = _mapper(callback)
    return all(mapper(value, i, sequence) for i, value in enumerate(sequence))


def sequence_indexOf(sequence, value):
    return next((i for i, item in enumerate(sequence) if item == value), -1)


def open_vfx(name, dependencies):
    module = import_module(name)
    module.configure(dependencies)
    return module


def vfx_export(module, name, args):
    result = _mapper(getattr(module, name))(*args)
    if isinstance(result, (dict, list, tuple)):
        return marshal(result)
    return result
